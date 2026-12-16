"""Deterministic money operations. All values are integer minor units."""
import calendar
import hashlib
from datetime import timedelta
from django.db import transaction
from django.db.models import Sum
from .models import Envelope, ReleaseRecord, Transaction, Wallet


def days_in_period(wallet):
    if wallet.period == Wallet.Period.WEEKLY:
        return 7
    return calendar.monthrange(wallet.period_start.year, wallet.period_start.month)[1]


def allocate_income(wallet, amount, note="Allowance"):
    if not isinstance(amount, int) or isinstance(amount, bool) or amount <= 0:
        raise ValueError("Income amount must be a positive integer in minor units.")
    with transaction.atomic():
        locked_wallet = Wallet.objects.select_for_update().get(pk=wallet.pk)
        envelopes = list(locked_wallet.envelopes.select_for_update().order_by("id"))
        if not envelopes:
            raise ValueError("Create an envelope plan before adding income.")
        planned_total = sum(item.planned_amount for item in envelopes)
        if planned_total > 0:
            weights = [item.planned_amount for item in envelopes]
            weight_total = planned_total
        else:
            # Backward compatibility for legacy wallets that predate amount-based plans.
            if sum(item.share_percent for item in envelopes) != 100:
                raise ValueError("Your envelope shares must total exactly 100 percent.")
            weights = [item.share_percent for item in envelopes]
            weight_total = 100
        allocations, remaining = [], amount
        for index, envelope in enumerate(envelopes):
            share = remaining if index == len(envelopes) - 1 else (amount * weights[index]) // weight_total
            remaining -= share
            envelope.balance += share
            allocations.append((envelope, share))
        locked_wallet.period_start = locked_wallet.simulated_today
        locked_wallet.save(update_fields=["period_start"])
        for envelope, share in allocations:
            envelope.period_start_balance = envelope.balance
            envelope.period_released = 0
            envelope.last_released_on = None
            # A fresh funding period may begin on the same simulated date.
            # Clear only idempotency guards; permanent transaction history remains intact.
            envelope.release_records.all().delete()
            envelope.save(update_fields=["balance", "period_start_balance", "period_released", "last_released_on"])
            if share:
                Transaction.objects.create(envelope=envelope, type=Transaction.Type.INCOME_ALLOCATION,
                    amount=share, simulated_date=locked_wallet.simulated_today, note=note)
        release_for_date(locked_wallet)
        wallet.period_start = locked_wallet.period_start
    return allocations


def release_for_date(wallet):
    days = days_in_period(wallet)
    elapsed = max(0, (wallet.simulated_today - wallet.period_start).days)
    if elapsed >= days:
        return
    with transaction.atomic():
        for envelope in wallet.envelopes.select_for_update().order_by("id"):
            if envelope.last_released_on == wallet.simulated_today:
                continue
            target = envelope.period_start_balance
            if envelope.release_rule == Envelope.ReleaseRule.DAILY and elapsed < days - 1:
                target = (envelope.period_start_balance * (elapsed + 1)) // days
            due = min(max(0, target - envelope.period_released), max(0, envelope.balance))
            _, created = ReleaseRecord.objects.get_or_create(
                envelope=envelope,
                simulated_date=wallet.simulated_today,
                defaults={"amount": due},
            )
            if not created:
                continue
            if due:
                envelope.balance -= due
                envelope.available_today += due
                envelope.period_released += due
                Transaction.objects.create(envelope=envelope, type=Transaction.Type.RELEASE,
                    amount=due, simulated_date=wallet.simulated_today, note="Scheduled allowance release")
            envelope.last_released_on = wallet.simulated_today
            envelope.save(update_fields=["balance", "available_today", "period_released", "last_released_on"])


def advance_day(wallet):
    with transaction.atomic():
        locked_wallet = Wallet.objects.select_for_update().get(pk=wallet.pk)
        locked_wallet.simulated_today += timedelta(days=1)
        locked_wallet.save(update_fields=["simulated_today"])
        release_for_date(locked_wallet)
    return locked_wallet


def spend(envelope, amount, note="", override=False, idempotency_key=None):
    if not isinstance(amount, int) or isinstance(amount, bool) or amount <= 0:
        raise ValueError("Spend amount must be a positive integer in minor units.")
    if not idempotency_key or len(idempotency_key) > 64:
        raise ValueError("A valid Idempotency-Key header is required for each spend.")
    normalized_note = note[:180]
    fingerprint = hashlib.sha256(
        f"{amount}:{normalized_note}:{bool(override)}".encode("utf-8")
    ).hexdigest()
    with transaction.atomic():
        envelope = Envelope.objects.select_for_update().select_related("wallet").get(pk=envelope.pk)
        existing = Transaction.objects.filter(envelope=envelope, idempotency_key=idempotency_key).first()
        if existing:
            if existing.request_fingerprint != fingerprint:
                raise ValueError("This Idempotency-Key was already used for a different spend.")
            return existing
        was_over_limit = amount > envelope.available_today
        if was_over_limit and not override:
            raise ValueError("This spend is above the amount available today. Confirm an override to continue.")
        envelope.available_today -= amount
        envelope.save(update_fields=["available_today"])
        return Transaction.objects.create(
            envelope=envelope,
            type=Transaction.Type.OVERRIDE_SPEND if was_over_limit else Transaction.Type.SPEND,
            amount=amount, simulated_date=envelope.wallet.simulated_today, note=normalized_note,
            idempotency_key=idempotency_key, request_fingerprint=fingerprint,
        )


def forecast(wallet):
    """Estimate first envelope to exhaust using observed average daily spending."""
    elapsed = max(1, (wallet.simulated_today - wallet.period_start).days + 1)
    days = days_in_period(wallet)
    remaining_days = max(0, days - (wallet.simulated_today - wallet.period_start).days - 1)
    results = []
    for envelope in wallet.envelopes.all():
        spent = envelope.transactions.filter(
            type__in=[Transaction.Type.SPEND, Transaction.Type.OVERRIDE_SPEND],
            simulated_date__gte=wallet.period_start,
        ).aggregate(total=Sum("amount"))["total"] or 0
        average = spent // elapsed
        remaining = envelope.balance + envelope.available_today
        days_left = None if average == 0 else max(0, remaining // average)
        results.append({
            "envelope_id": envelope.id, "name": envelope.name, "remaining": remaining,
            "average_daily_spend": average, "estimated_days_until_empty": days_left,
            "predicted_empty_on": (wallet.simulated_today + timedelta(days=days_left)).isoformat() if days_left is not None else None,
            "days_remaining_in_period": remaining_days,
        })
    at_risk = [item for item in results if item["estimated_days_until_empty"] is not None]
    first = min(at_risk, key=lambda item: item["estimated_days_until_empty"]) if at_risk else None
    return {"simulated_today": wallet.simulated_today.isoformat(), "first_to_run_out": first, "envelopes": results}
