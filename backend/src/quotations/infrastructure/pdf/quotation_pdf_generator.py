from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from html import escape
from io import BytesIO
from pathlib import Path
from zoneinfo import ZoneInfo

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


# PERSONALIZAR: cambia estos textos si la empresa modifica su nombre, giro o títulos.
COMPANY_NAME = "TROQUELES SPÍNDOLA"
COMPANY_BUSINESS_LINE = "Troqueles y acuñación"
DOCUMENT_TITLE = "COTIZACIÓN"
CONCEPTS_TITLE = "CONCEPTOS COTIZADOS"
FOOTER_TEXT = "Documento de cotización"

# PERSONALIZAR: añade los datos reales de la empresa. Los campos vacíos no se muestran.
COMPANY_RFC = ""
COMPANY_PHONE = ""
COMPANY_EMAIL = ""
COMPANY_ADDRESS = ""

# PERSONALIZAR: reemplaza assets/logo_spindola.png por un nuevo logo con el mismo nombre.
# Si el nuevo archivo tiene otro nombre o carpeta, cambia LOGO_PATH. Usa PNG o JPG.
LOGO_PATH = Path(__file__).resolve().parent / "assets" / "logo_spindola.png"
LOGO_WIDTH_MM = 27

# PERSONALIZAR: cambia estos colores (hexadecimal) para actualizar el diseño del PDF.
PRIMARY_COLOR = "#14253B"
ACCENT_COLOR = "#2563A6"
SECONDARY_TEXT_COLOR = "#66758A"
LIGHT_BACKGROUND_COLOR = "#EDF3F9"
BORDER_COLOR = "#DDE5EE"

# PERSONALIZAR: texto opcional debajo de los totales; vacío significa que no se muestra.
COMMERCIAL_NOTES = "Válido por 30 días. Precios sujetos a cambio sin previo aviso. No incluye impuestos ni gastos de envío."


@dataclass(frozen=True)
class QuotationPdfItem:
    description: str
    quantity: str | int | float | Decimal
    unit_price: str | int | float | Decimal
    total: str | int | float | Decimal


@dataclass(frozen=True)
class QuotationPdfData:
    id: str
    customer_name: str
    status: str
    currency: str
    tax_rate: str | int | float | Decimal
    created_at: datetime | None
    items: list[QuotationPdfItem]
    subtotal: str | int | float | Decimal
    tax: str | int | float | Decimal
    total: str | int | float | Decimal


def generate_quotation_pdf(data: QuotationPdfData) -> bytes:
    buffer = BytesIO()
    page_width, _ = A4
    margin = 18 * mm
    content_width = page_width - 2 * margin

    navy = colors.HexColor(PRIMARY_COLOR)
    blue = colors.HexColor(ACCENT_COLOR)
    muted = colors.HexColor(SECONDARY_TEXT_COLOR)
    pale = colors.HexColor(LIGHT_BACKGROUND_COLOR)
    border = colors.HexColor(BORDER_COLOR)

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=margin,
        leftMargin=margin,
        topMargin=18 * mm,
        bottomMargin=21 * mm,
        title=f"{DOCUMENT_TITLE.title()} {data.id}",
        author=COMPANY_NAME,
    )

    title_style = ParagraphStyle(
        "QuoteCompanyTitle",
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=19,
        textColor=navy,
    )
    subtitle_style = ParagraphStyle(
        "QuoteSubtitle",
        fontName="Helvetica",
        fontSize=8.5,
        leading=12,
        textColor=muted,
    )
    heading_style = ParagraphStyle(
        "QuoteHeading",
        fontName="Helvetica-Bold",
        fontSize=9,
        leading=13,
        textColor=navy,
    )
    text_style = ParagraphStyle(
        "QuoteText",
        fontName="Helvetica",
        fontSize=9,
        leading=14,
        textColor=navy,
        wordWrap="CJK",
    )
    label_style = ParagraphStyle(
        "QuoteLabel",
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        textColor=muted,
    )
    table_header_style = ParagraphStyle(
        "QuoteTableHeader",
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=11,
        textColor=colors.white,
    )
    right_style = ParagraphStyle(
        "QuoteRight",
        parent=text_style,
        alignment=TA_RIGHT,
    )
    center_style = ParagraphStyle(
        "QuoteCenter",
        parent=text_style,
        alignment=TA_CENTER,
    )

    status_text = {
        "DRAFT": "BORRADOR - NO ENVIAR",
        "SENT": "ENVIADA",
        "ACCEPTED": "ACEPTADA",
        "REJECTED": "RECHAZADA",
        "CANCELLED": "CANCELADA",
    }.get(data.status, data.status)

    def safe(value: str) -> str:
        return escape(value).replace("\n", "<br/>")

    def money(value: str | int | float | Decimal) -> str:
        return f"{safe(data.currency)} {Decimal(str(value)):,.2f}"

    def quantity(value: str | int | float | Decimal) -> str:
        number = Decimal(str(value))
        return (
            f"{number:,.0f}"
            if number == number.to_integral_value()
            else f"{number.normalize():f}"
        )

    created_at = (
        data.created_at.astimezone(ZoneInfo("America/Mexico_City")).strftime(
            "%d/%m/%Y"
        )
        if data.created_at is not None and data.created_at.tzinfo is not None
        else data.created_at.strftime("%d/%m/%Y")
        if data.created_at is not None
        else "No registrada"
    )

    if not LOGO_PATH.is_file():
        raise FileNotFoundError(
            f"No se encontró el logo en {LOGO_PATH}. "
            "Copia logo_spindola.png dentro de la carpeta assets."
        )

    logo_width, logo_height = ImageReader(str(LOGO_PATH)).getSize()
    logo = Image(
        str(LOGO_PATH),
        width=LOGO_WIDTH_MM * mm,
        height=LOGO_WIDTH_MM * mm * logo_height / logo_width,
    )

    company_lines = [
        Paragraph(safe(COMPANY_NAME), title_style),
        Paragraph(safe(COMPANY_BUSINESS_LINE), subtitle_style),
    ]

    details = [
        f"RFC: {COMPANY_RFC.strip()}" if COMPANY_RFC.strip() else "",
        f"Tel.: {COMPANY_PHONE.strip()}" if COMPANY_PHONE.strip() else "",
        COMPANY_EMAIL.strip(),
        COMPANY_ADDRESS.strip(),
    ]
    details = [detail for detail in details if detail]

    if details:
        company_lines.append(
            Paragraph("<br/>".join(safe(detail) for detail in details), subtitle_style)
        )

    document_title_style = ParagraphStyle(
        "QuoteDocumentName",
        fontName="Helvetica-Bold",
        fontSize=14,
        leading=18,
        alignment=TA_RIGHT,
        textColor=blue,
    )

    header = Table(
        [[logo, company_lines, Paragraph(safe(DOCUMENT_TITLE), document_title_style)]],
        colWidths=[31 * mm, content_width - 31 * mm - 46 * mm, 46 * mm],
    )
    header.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )

    story = [
        header,
        Spacer(1, 5 * mm),
        HRFlowable(width="100%", thickness=2, color=blue),
        Spacer(1, 7 * mm),
    ]

    client_box = Table(
        [
            [
                Paragraph("CLIENTE", label_style),
                Paragraph("DATOS DE COTIZACIÓN", label_style),
            ],
            [
                Paragraph(
                    safe(data.customer_name),
                    ParagraphStyle(
                        "QuoteClientName",
                        parent=heading_style,
                        fontSize=11,
                        leading=15,
                    ),
                ),
                Paragraph(f"Fecha: {safe(created_at)}", text_style),
            ],
            ["", Paragraph(f"Estado: {safe(status_text)}", text_style)],
            [
                "",
                Paragraph(
                    f"ID: {safe(data.id)}",
                    ParagraphStyle(
                        "QuoteIdentifier", parent=subtitle_style, fontSize=7.5, leading=11
                    ),
                ),
            ],
        ],
        colWidths=[content_width * 0.48, content_width * 0.52],
    )
    client_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), pale),
                ("BOX", (0, 0), (-1, -1), 0.5, border),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, 0), 11),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
                ("BOTTOMPADDING", (0, 1), (-1, -1), 8),
            ]
        )
    )
    story += [
        client_box,
        Spacer(1, 11 * mm),
        Paragraph(safe(CONCEPTS_TITLE), heading_style),
        Spacer(1, 4 * mm),
    ]

    rows = [
        [
            Paragraph("Descripción", table_header_style),
            Paragraph("Cantidad", table_header_style),
            Paragraph("Precio unitario", table_header_style),
            Paragraph("Importe", table_header_style),
        ]
    ]
    for item in data.items:
        rows.append(
            [
                Paragraph(safe(item.description), text_style),
                Paragraph(quantity(item.quantity), center_style),
                Paragraph(money(item.unit_price), right_style),
                Paragraph(money(item.total), right_style),
            ]
        )

    if not data.items:
        rows.append([Paragraph("Sin conceptos registrados", text_style), "", "", ""])

    concepts = Table(
        rows,
        colWidths=[
            content_width * 0.47,
            content_width * 0.11,
            content_width * 0.21,
            content_width * 0.21,
        ],
        repeatRows=1,
        hAlign="LEFT",
    )
    concepts.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("LINEBELOW", (0, 1), (-1, -1), 0.4, border),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, -1), 9),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
                (
                    "ROWBACKGROUNDS",
                    (0, 1),
                    (-1, -1),
                    [colors.white, colors.HexColor("#F8FAFC")],
                ),
            ]
        )
    )
    story += [concepts, Spacer(1, 8 * mm)]

    rate = Decimal(str(data.tax_rate))
    rate_text = f"{rate.normalize():f}%"

    totals = Table(
        [
            [
                Paragraph("Subtotal", label_style),
                Paragraph(money(data.subtotal), right_style),
            ],
            [
                Paragraph(f"Impuesto ({rate_text})", label_style),
                Paragraph(money(data.tax), right_style),
            ],
            [
                Paragraph("TOTAL", heading_style),
                Paragraph(
                    money(data.total),
                    ParagraphStyle(
                        "QuoteTotal",
                        parent=right_style,
                        fontName="Helvetica-Bold",
                        fontSize=11,
                        leading=15,
                    ),
                ),
            ],
        ],
        colWidths=[56 * mm, 39 * mm],
        hAlign="RIGHT",
    )
    totals.setStyle(
        TableStyle(
            [
                ("LINEABOVE", (0, 2), (-1, 2), 1.2, blue),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(KeepTogether(totals))

    if COMMERCIAL_NOTES.strip():
        story += [
            Spacer(1, 10 * mm),
            Paragraph("NOTAS COMERCIALES", heading_style),
            Spacer(1, 3 * mm),
            Paragraph(safe(COMMERCIAL_NOTES.strip()), text_style),
        ]

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setStrokeColor(border)
        canvas.line(margin, 16 * mm, page_width - margin, 16 * mm)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(muted)
        canvas.drawString(margin, 11 * mm, f"{COMPANY_NAME} | {FOOTER_TEXT}")
        canvas.drawRightString(page_width - margin, 11 * mm, f"Página {doc.page}")
        canvas.restoreState()

    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()
