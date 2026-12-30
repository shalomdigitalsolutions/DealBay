import sqlite3
from datetime import datetime
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Creates a safe, timestamped backup of the active SQLite database (or prints mysqldump command for MySQL)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--output-dir",
            default=str(Path(settings.BASE_DIR) / "backups"),
            help="Directory to write backup files into.",
        )

    def handle(self, *args, **options):
        db = settings.DATABASES["default"]
        engine = db.get("ENGINE", "")
        out_dir = Path(options["output_dir"])
        out_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")

        if "sqlite3" in engine:
            src_path = Path(db["NAME"])
            dest_path = out_dir / f"dealbay-sqlite-{stamp}.sqlite3"
            src = sqlite3.connect(str(src_path))
            dst = sqlite3.connect(str(dest_path))
            try:
                src.backup(dst)
            finally:
                dst.close()
                src.close()
            size_kb = dest_path.stat().st_size / 1024
            self.stdout.write(self.style.SUCCESS(f"Backup created: {dest_path} ({size_kb:.1f} KB)"))
            return

        # MySQL guidance (safe command without printing passwords inline)
        dest_sql = out_dir / f"dealbay-mysql-{stamp}.sql"
        self.stdout.write(
            f"Run mysqldump securely using a defaults file or MYSQL_PWD env var:\n"
            f"mysqldump --single-transaction --routines --triggers -h {db.get('HOST')} -P {db.get('PORT')} "
            f"-u {db.get('USER')} {db.get('NAME')} > {dest_sql}"
        )
