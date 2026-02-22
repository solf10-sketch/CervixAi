"""
PDF generation with ReportLab.
Disclaimer médico obrigatório em todos os PDFs gerados.
"""
import io
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    HRFlowable,
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

DISCLAIMER_TEXT = (
    "AVISO IMPORTANTE — FERRAMENTA AUXILIAR DE TRIAGEM: "
    "Este sistema utiliza inteligência artificial como ferramenta auxiliar de triagem. "
    "Os resultados NÃO constituem diagnóstico médico e NÃO substituem a avaliação clínica "
    "de profissional habilitado. Decisão diagnóstica e terapêutica é de responsabilidade "
    "exclusiva do médico assistente (CFM / Lei 13.787/2018)."
)

RISK_COLORS = {
    "normal": colors.HexColor("#16a34a"),        # green-600
    "intermediary": colors.HexColor("#ca8a04"),  # yellow-600
    "high": colors.HexColor("#dc2626"),          # red-600
    "inconclusive": colors.HexColor("#6b7280"),  # gray-500
}

RISK_LABELS = {
    "normal": "NORMAL / BAIXO RISCO",
    "intermediary": "RISCO INTERMEDIÁRIO",
    "high": "ALTO RISCO",
    "inconclusive": "INCONCLUSIVO",
}


def generate_exam_pdf(
    *,
    exam_id: str,
    patient_name: str,
    patient_cpf: str,
    patient_dob: str,
    physician_name: str,
    physician_crm: str,
    exam_date: datetime,
    risk_level: str,
    confidence_score: float,
    class_probabilities: dict,
    clinical_review: str | None,
    notes: str | None,
    image_bytes: bytes | None = None,
) -> bytes:
    """Generate a PDF report for a cervical exam and return as bytes."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=2 * cm,
        leftMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
        title=f"Laudo CervixAI — Exame {exam_id[:8]}",
    )

    styles = getSampleStyleSheet()
    story = []

    # ── Header ──────────────────────────────────────────────
    header_style = ParagraphStyle(
        "Header",
        parent=styles["Title"],
        fontSize=18,
        textColor=colors.HexColor("#1e3a5f"),
        spaceAfter=4,
    )
    story.append(Paragraph("CervixAI — Laudo de Triagem Cervical", header_style))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#1e3a5f")))
    story.append(Spacer(1, 0.4 * cm))

    # ── DISCLAIMER (mandatory, prominent) ───────────────────
    disclaimer_style = ParagraphStyle(
        "Disclaimer",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.white,
        backColor=colors.HexColor("#7f1d1d"),
        borderPad=8,
        borderColor=colors.HexColor("#7f1d1d"),
        leading=13,
        spaceAfter=12,
    )
    story.append(Paragraph(DISCLAIMER_TEXT, disclaimer_style))
    story.append(Spacer(1, 0.3 * cm))

    # ── Patient Info ─────────────────────────────────────────
    section_style = ParagraphStyle(
        "Section",
        parent=styles["Heading2"],
        fontSize=11,
        textColor=colors.HexColor("#1e3a5f"),
        spaceAfter=6,
    )
    story.append(Paragraph("Dados do Paciente", section_style))
    patient_data = [
        ["Nome:", patient_name, "CPF:", _mask_cpf(patient_cpf)],
        ["Data de Nascimento:", patient_dob, "Data do Exame:", exam_date.strftime("%d/%m/%Y %H:%M")],
    ]
    patient_table = Table(patient_data, colWidths=[4 * cm, 7 * cm, 3.5 * cm, 4 * cm])
    patient_table.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(patient_table)
    story.append(Spacer(1, 0.4 * cm))

    # ── Exam Image ───────────────────────────────────────────
    if image_bytes:
        story.append(Paragraph("Imagem do Exame", section_style))
        img_buffer = io.BytesIO(image_bytes)
        max_w = 15 * cm
        max_h = 10 * cm
        rl_img = RLImage(img_buffer, width=max_w, height=max_h, kind="proportional")
        story.append(rl_img)
        story.append(Spacer(1, 0.4 * cm))

    # ── Risk Result ──────────────────────────────────────────
    story.append(Paragraph("Resultado da Análise por IA", section_style))
    risk_color = RISK_COLORS.get(risk_level, colors.gray)
    risk_label = RISK_LABELS.get(risk_level, risk_level.upper())
    risk_style = ParagraphStyle(
        "Risk",
        parent=styles["Normal"],
        fontSize=16,
        textColor=colors.white,
        backColor=risk_color,
        borderPad=10,
        alignment=TA_CENTER,
        spaceAfter=8,
        fontName="Helvetica-Bold",
    )
    story.append(Paragraph(risk_label, risk_style))

    # Confidence + probabilities
    prob_data = [
        ["Métrica", "Valor"],
        ["Confiança", f"{confidence_score * 100:.1f}%"],
        ["P(Normal)", f"{class_probabilities.get('normal', 0) * 100:.1f}%"],
        ["P(Intermediário)", f"{class_probabilities.get('intermediary', 0) * 100:.1f}%"],
        ["P(Alto Risco)", f"{class_probabilities.get('high', 0) * 100:.1f}%"],
    ]
    prob_table = Table(prob_data, colWidths=[8 * cm, 8 * cm])
    prob_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a5f")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (1, 0), (1, -1), "CENTER"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(prob_table)
    story.append(Spacer(1, 0.4 * cm))

    # ── Clinical Notes (if any) ──────────────────────────────
    if notes:
        story.append(Paragraph("Observações do Exame", section_style))
        story.append(Paragraph(notes, styles["Normal"]))
        story.append(Spacer(1, 0.3 * cm))

    # ── Clinical Review (physician) ──────────────────────────
    if clinical_review:
        story.append(Paragraph("Revisão Clínica do Médico", section_style))
        review_style = ParagraphStyle(
            "Review",
            parent=styles["Normal"],
            backColor=colors.HexColor("#f0fdf4"),
            borderPad=8,
            leading=14,
        )
        story.append(Paragraph(clinical_review, review_style))
        story.append(Spacer(1, 0.3 * cm))
    else:
        story.append(Paragraph("Revisão Clínica do Médico", section_style))
        story.append(Paragraph("<i>Pendente de revisão clínica.</i>", styles["Normal"]))
        story.append(Spacer(1, 0.3 * cm))

    # ── Physician signature ──────────────────────────────────
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#94a3b8")))
    story.append(Spacer(1, 0.3 * cm))
    sig_style = ParagraphStyle("Sig", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#475569"))
    story.append(Paragraph(f"Profissional responsável: <b>{physician_name}</b> — {physician_crm}", sig_style))
    story.append(Paragraph(f"Gerado em: {datetime.now().strftime('%d/%m/%Y às %H:%M')}", sig_style))
    story.append(Paragraph(f"ID do exame: {exam_id}", sig_style))

    doc.build(story)
    buffer.seek(0)
    return buffer.read()


def _mask_cpf(cpf: str) -> str:
    if len(cpf) == 11:
        return f"{cpf[:3]}.{cpf[3:6]}.{cpf[6:9]}-{cpf[9:]}"
    return cpf
