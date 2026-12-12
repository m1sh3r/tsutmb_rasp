import argparse
import json
from pathlib import Path

from backend.parser.pipeline import run_parser_pipeline


def main() -> None:
    parser = argparse.ArgumentParser(
        prog='python -m backend.parser',
        description='Сбор и разбор опубликованного очного расписания института ТГУ',
    )
    parser.add_argument(
        '--data-dir',
        type=Path,
        default=Path('data'),
        help='Каталог хранения raw и processed данных',
    )
    parser.add_argument(
        '--force-download',
        action='store_true',
        help='Перезагрузить HTML и PDF с сайта ТГУ вместо повторного использования кэша',
    )
    args = parser.parse_args()
    summary = run_parser_pipeline(
        data_dir=args.data_dir,
        force_download=bool(args.force_download),
    )
    print(json.dumps(summary.model_dump(mode='json'), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
