"""Generate the ElytePOS Windows icon (build/icon.ico and build/icon.png)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
HERE.mkdir(parents=True, exist_ok=True)

NAVY = (15, 23, 42, 255)
EMERALD = (16, 185, 129, 255)
AMBER = (251, 191, 36, 255)


def font(size, bold=True):
    name = "seguisb.ttf" if bold else "segoeui.ttf"
    candidates = [Path("C:/Windows/Fonts") / name, Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")]
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default()


def draw_logo(size):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    radius = int(size * 0.22)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=NAVY)

    inner = int(size * 0.09)
    draw.rounded_rectangle((inner, inner, size - inner, size - inner), radius=int(radius * 0.7), outline=(51, 65, 85, 255), width=max(1, size // 64))

    f = font(int(size * 0.56))
    text = "E"
    box = draw.textbbox((0, 0), text, font=f)
    w, h = box[2] - box[0], box[3] - box[1]
    draw.text(((size - w) / 2 - box[0], (size - h) / 2 - box[1] - size * 0.02), text, font=f, fill=EMERALD)

    dot = int(size * 0.055)
    cx, cy = int(size * 0.72), int(size * 0.28)
    draw.ellipse((cx - dot, cy - dot, cx + dot, cy + dot), fill=AMBER)
    return image


logo = draw_logo(256)
logo.save(HERE / "icon.png")

sizes = [(n, n) for n in (16, 24, 32, 48, 64, 128, 256)]
logo.save(HERE / "icon.ico", sizes=sizes)
print("Generated", HERE / "icon.ico", "and", HERE / "icon.png")
