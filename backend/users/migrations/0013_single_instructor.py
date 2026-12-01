"""The academy has one instructor (Raouia, the admin): the teacher role goes.
Any remaining teacher account becomes a student; courses they were set on
keep pointing to them until an admin is set as instructor."""
from django.db import migrations, models


def teachers_to_students(apps, schema_editor):
    apps.get_model('users', 'CustomUser').objects.filter(role='teacher').update(role='student')


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0012_remove_bequer_leftovers'),
    ]

    operations = [
        migrations.RunPython(teachers_to_students, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='customuser',
            name='role',
            field=models.CharField(choices=[('admin', 'Admin'), ('manager', 'Manager'), ('student', 'Student')], default='student', max_length=20),
        ),
    ]
