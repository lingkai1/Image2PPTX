#!/usr/bin/env python3
"""Generate one image through an OpenAI-compatible Images API."""

from __future__ import annotations

import argparse
import base64
import os
from pathlib import Path
import sys
from urllib.request import Request, urlopen


def fail(message: str) -> None:
    print(f"Error: {message}", file=sys.stderr)
    raise SystemExit(1)


def read_prompt(args: argparse.Namespace) -> str:
    if bool(args.prompt) == bool(args.prompt_file):
        fail("Use exactly one of --prompt or --prompt-file.")
    if args.prompt_file:
        try:
            text = Path(args.prompt_file).read_text(encoding="utf-8").strip()
        except OSError as error:
            fail(f"Cannot read prompt file: {error}")
    else:
        text = args.prompt.strip()
    if not text:
        fail("Prompt must not be empty.")
    return text


def download(url: str, timeout: float) -> bytes:
    request = Request(url, headers={"User-Agent": "openai-compatible-imagegen"})
    with urlopen(request, timeout=timeout) as response:
        return response.read()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prompt")
    parser.add_argument("--prompt-file")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--model", default="gpt-image-2")
    parser.add_argument("--size", default="auto")
    parser.add_argument("--quality", default="high", choices=("low", "medium", "high", "auto"))
    parser.add_argument("--output-format", default="png", choices=("png", "jpeg", "webp"))
    parser.add_argument("--base-url", default=os.getenv("OPENAI_BASE_URL"))
    parser.add_argument("--timeout", type=float, default=300.0)
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    prompt = read_prompt(args)
    api_key = os.getenv("OPENAI_API_KEY")
    if not args.base_url:
        fail("Set OPENAI_BASE_URL or pass --base-url.")
    if not api_key and not args.dry_run:
        fail("Set OPENAI_API_KEY in the environment.")
    if args.out.exists() and not args.force:
        fail(f"Output already exists: {args.out} (pass --force to overwrite)")

    payload = {
        "model": args.model,
        "size": args.size,
        "quality": args.quality,
        "output_format": args.output_format,
        "out": str(args.out),
    }
    if args.dry_run:
        print("Dry run:", payload)
        return

    try:
        from openai import OpenAI
    except ImportError:
        fail("Missing dependency: install with `python3 -m pip install openai`.")

    try:
        client = OpenAI(
            api_key=api_key,
            base_url=args.base_url,
            timeout=args.timeout,
            max_retries=0,
        )
        result = client.images.generate(
            model=args.model,
            prompt=prompt,
            size=args.size,
            quality=args.quality,
            output_format=args.output_format,
            n=1,
        )
        item = result.data[0] if result.data else None
        encoded = getattr(item, "b64_json", None) if item else None
        image_url = getattr(item, "url", None) if item else None
        if encoded:
            image_bytes = base64.b64decode(encoded)
        elif image_url:
            image_bytes = download(image_url, args.timeout)
        else:
            fail("Provider returned no image data (expected b64_json or url).")
    except Exception as error:
        fail(f"Image generation failed: {type(error).__name__}: {error}")

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(image_bytes)
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()
