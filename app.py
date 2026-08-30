import io

from flask import Flask, Response, render_template, request, send_file
from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

app = Flask(__name__)

# Paper sizes in millimetres (portrait, width x height).
PAPER_SIZES_MM = {
    "A3": (297.0, 420.0),
    "A4": (210.0, 297.0),
    "A5": (148.0, 210.0),
    "Letter": (215.9, 279.4),
    "Legal": (215.9, 355.6),
}

PATTERNS = {"dots", "lines", "grid"}


class ValidationError(ValueError):
    pass


def parse_options(data):
    paper = data.get("paper", "A4")
    if paper not in PAPER_SIZES_MM:
        raise ValidationError(f"Unknown paper size: {paper}")

    orientation = data.get("orientation", "portrait")
    if orientation not in ("portrait", "landscape"):
        raise ValidationError(f"Unknown orientation: {orientation}")

    pattern = data.get("pattern", "dots")
    if pattern not in PATTERNS:
        raise ValidationError(f"Unknown pattern: {pattern}")

    def as_float(key, default, lo, hi):
        try:
            value = float(data.get(key, default))
        except (TypeError, ValueError):
            raise ValidationError(f"Invalid value for {key}")
        if not (lo <= value <= hi):
            raise ValidationError(f"{key} must be between {lo} and {hi}")
        return value

    spacing = as_float("spacing", 5, 1, 100)
    line_width = as_float("lineWidth", 0.3, 0.05, 5)
    margin = as_float("margin", 10, 0, 50)

    color = data.get("color", "#8899aa")
    if not isinstance(color, str) or not color.startswith("#") or len(color) not in (4, 7):
        raise ValidationError(f"Invalid color: {color}")

    return {
        "paper": paper,
        "orientation": orientation,
        "pattern": pattern,
        "spacing": spacing,
        "line_width": line_width,
        "margin": margin,
        "color": color,
    }


def page_size_pt(paper, orientation):
    width_mm, height_mm = PAPER_SIZES_MM[paper]
    if orientation == "landscape":
        width_mm, height_mm = height_mm, width_mm
    return width_mm * mm, height_mm * mm


def draw_pattern(pdf, opts):
    width_pt, height_pt = page_size_pt(opts["paper"], opts["orientation"])
    margin_pt = opts["margin"] * mm
    spacing_pt = opts["spacing"] * mm
    line_width_pt = opts["line_width"] * mm
    color = HexColor(opts["color"])

    x0, x1 = margin_pt, width_pt - margin_pt
    y0, y1 = margin_pt, height_pt - margin_pt
    if x1 <= x0 or y1 <= y0:
        raise ValidationError("Margin is too large for the selected paper size")

    pdf.setStrokeColor(color)
    pdf.setFillColor(color)
    pdf.setLineWidth(line_width_pt)

    pattern = opts["pattern"]

    if pattern in ("lines", "grid"):
        y = y0
        while y <= y1 + 1e-6:
            pdf.line(x0, y, x1, y)
            y += spacing_pt

    if pattern == "grid":
        x = x0
        while x <= x1 + 1e-6:
            pdf.line(x, y0, x, y1)
            x += spacing_pt

    if pattern == "dots":
        radius = max(line_width_pt / 2, 0.15 * mm)
        y = y0
        while y <= y1 + 1e-6:
            x = x0
            while x <= x1 + 1e-6:
                pdf.circle(x, y, radius, stroke=0, fill=1)
                x += spacing_pt
            y += spacing_pt


@app.route("/")
def index():
    return render_template(
        "index.html",
        paper_sizes=sorted(PAPER_SIZES_MM.keys()),
    )


@app.route("/api/generate-pdf", methods=["POST"])
def generate_pdf():
    try:
        opts = parse_options(request.get_json(force=True, silent=True) or {})
    except ValidationError as exc:
        return Response(str(exc), status=400)

    width_pt, height_pt = page_size_pt(opts["paper"], opts["orientation"])
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=(width_pt, height_pt))
    draw_pattern(pdf, opts)
    pdf.showPage()
    pdf.save()
    buffer.seek(0)

    return send_file(
        buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"ink-grid-{opts['pattern']}-{opts['paper']}.pdf",
    )


if __name__ == "__main__":
    app.run()
