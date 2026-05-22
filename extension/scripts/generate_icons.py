from pathlib import Path
import sys

from PIL import Image


def main() -> int:
    if len(sys.argv) != 3:
        print("Usage: generate_icons.py <source_png> <output_dir>")
        return 1

    source = Path(sys.argv[1])
    output_dir = Path(sys.argv[2])

    if not source.exists():
        print(f"Icon source not found: {source}")
        return 1

    output_dir.mkdir(parents=True, exist_ok=True)

    image = Image.open(source).convert("RGBA")

    for size in (16, 32, 48, 128):
      resized = image.resize((size, size), Image.LANCZOS)
      resized.save(output_dir / f"icon-{size}.png")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
