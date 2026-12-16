"""Wallet API serializers and input validation."""
from rest_framework import serializers
from .models import Envelope, Transaction, Wallet


class WalletCreateSerializer(serializers.Serializer):
    period = serializers.ChoiceField(choices=Wallet.Period.choices)
    currency = serializers.RegexField(r"^[A-Z]{3}$", default="NGN")


class EnvelopeInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=60)
    planned_amount = serializers.IntegerField(min_value=1)
    release_rule = serializers.ChoiceField(choices=Envelope.ReleaseRule.choices)
    id = serializers.IntegerField(required=False)

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Give this envelope a name.")
        return value


class EnvelopePlanSerializer(serializers.Serializer):
    envelopes = EnvelopeInputSerializer(many=True, allow_empty=False)

    def validate_envelopes(self, value):
        names = [item["name"].strip().lower() for item in value]
        if len(names) != len(set(names)):
            raise serializers.ValidationError("Envelope names must be unique.")
        if sum(item["planned_amount"] for item in value) <= 0:
            raise serializers.ValidationError("Your plan total must be greater than zero.")
        return value


class IncomeSerializer(serializers.Serializer):
    amount = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=180, required=False, allow_blank=True, default="Allowance")


class SpendSerializer(serializers.Serializer):
    amount = serializers.IntegerField(min_value=1)
    note = serializers.CharField(max_length=180, required=False, allow_blank=True, default="")
    override = serializers.BooleanField(required=False, default=False)


class EnvelopeSerializer(serializers.ModelSerializer):
    has_transactions = serializers.SerializerMethodField()

    def get_has_transactions(self, obj):
        return obj.transactions.exists()

    class Meta:
        model = Envelope
        fields = ("id", "name", "planned_amount", "share_percent", "release_rule", "balance", "available_today", "has_transactions")


class TransactionSerializer(serializers.ModelSerializer):
    envelope_name = serializers.CharField(source="envelope.name", read_only=True)
    class Meta:
        model = Transaction
        fields = ("id", "envelope", "envelope_name", "type", "amount", "created_at", "simulated_date", "note")
