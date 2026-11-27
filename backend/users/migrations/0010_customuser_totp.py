from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0009_customuser_certificate_name_customuser_phone_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='customuser',
            name='totp_secret',
            field=models.CharField(blank=True, max_length=64, verbose_name='Secret 2FA'),
        ),
        migrations.AddField(
            model_name='customuser',
            name='totp_enabled',
            field=models.BooleanField(default=False, verbose_name='2FA activée'),
        ),
        migrations.AddField(
            model_name='customuser',
            name='totp_last_step',
            field=models.BigIntegerField(default=-1, verbose_name='Dernier pas 2FA utilisé'),
        ),
    ]
