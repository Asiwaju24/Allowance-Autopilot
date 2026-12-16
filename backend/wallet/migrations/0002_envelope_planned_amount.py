# Store each student's intended category budget in the wallet currency's minor unit.
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("wallet", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="envelope",
            name="planned_amount",
            field=models.PositiveBigIntegerField(default=0),
        ),
    ]
