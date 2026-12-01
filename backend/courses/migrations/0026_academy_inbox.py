"""One academy inbox instead of student↔teacher chats; complaints removed.

The old conversations were between a student and a teacher. The academy now
has one instructor, so threads are member ↔ academy. Old threads and
complaints are dropped (the feature was switched off; no production data)."""
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('courses', '0025_remove_bequer_leftovers'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.DeleteModel(name='Message'),
        migrations.DeleteModel(name='Conversation'),
        migrations.DeleteModel(name='Complaint'),
        migrations.CreateModel(
            name='Conversation',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('member', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='academy_conversation', to=settings.AUTH_USER_MODEL, verbose_name='Membre')),
            ],
            options={'verbose_name': 'Conversation', 'verbose_name_plural': 'Conversations', 'ordering': ['-updated_at']},
        ),
        migrations.CreateModel(
            name='Message',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('from_academy', models.BooleanField(default=False, verbose_name="Envoyé par l'académie")),
                ('body', models.TextField(verbose_name='Message')),
                ('sent_at', models.DateTimeField(auto_now_add=True)),
                ('is_read', models.BooleanField(default=False)),
                ('conversation', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='messages', to='courses.conversation', verbose_name='Conversation')),
                ('sender', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='chat_messages', to=settings.AUTH_USER_MODEL, verbose_name='Expéditeur')),
            ],
            options={'verbose_name': 'Message', 'verbose_name_plural': 'Messages', 'ordering': ['sent_at', 'id']},
        ),
    ]
