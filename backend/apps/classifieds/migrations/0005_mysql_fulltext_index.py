from django.db import migrations


def add_mysql_fulltext_index(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT COUNT(1)
            FROM INFORMATION_SCHEMA.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'classified_ads'
              AND INDEX_NAME = 'ft_cls_title_desc'
            """
        )
        exists = cursor.fetchone()[0] > 0
        if not exists:
            cursor.execute(
                "ALTER TABLE classified_ads ADD FULLTEXT INDEX ft_cls_title_desc (title, description)"
            )


def remove_mysql_fulltext_index(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT COUNT(1)
            FROM INFORMATION_SCHEMA.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'classified_ads'
              AND INDEX_NAME = 'ft_cls_title_desc'
            """
        )
        exists = cursor.fetchone()[0] > 0
        if exists:
            cursor.execute("ALTER TABLE classified_ads DROP INDEX ft_cls_title_desc")


class Migration(migrations.Migration):
    dependencies = [
        ("classifieds", "0004_alter_classifiedad_options_and_more"),
    ]

    operations = [
        migrations.RunPython(add_mysql_fulltext_index, remove_mysql_fulltext_index),
    ]
