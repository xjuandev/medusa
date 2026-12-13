#!/usr/bin/env python3
"""Builds the README diagrams with the diagram-design skill's rules.

    python3 docs/diagrams/src/build.py

For each diagram it writes the source page (docs/diagrams/src/<name>.html), checks it
with the skill's self-check and geometry checker, and exports the SVG that GitHub
shows (docs/diagrams/<name>.svg).

- Skin: Medusa's brand (indigo accent, slate ink, warm paper), system fonts, so the
  SVG renders the same on GitHub with no font requests.
- Type ramp: the skill's "presentation" one (16 px names on a 1280 canvas), so the
  text stays readable when GitHub shrinks the image to the README's width.
- Icons: AWS's official Architecture Icons (icons/, from aws.amazon.com/architecture/icons,
  release 07312026), unmodified; two generic ones from the skill for non-AWS parts.
"""

import html
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
SKILL = Path.home() / '.claude/plugins/cache/diagram-design/diagram-design/2.6.136/skills/diagram-design'
REPO_SCRIPTS = Path.home() / '.claude/plugins/marketplaces/diagram-design/scripts'

# ── skin ─────────────────────────────────────────────────────────────────────
PAPER = '#fafaf9'
INK = '#0f172a'
MUTED = '#475569'
SOFT = '#64748b'
ACCENT = '#4f46e5'
LINK = '#0f766e'
INK_A = lambda a: f'rgba(15,23,42,{a})'  # noqa: E731
ACCENT_A = lambda a: f'rgba(79,70,229,{a})'  # noqa: E731

SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace"

NAME_PX, SUB_PX, LABEL_PX, HEAD_PX = 16, 12, 12, 14

KINDS = {  # node treatments from the skill's style guide
    'focal': (ACCENT_A(0.08), ACCENT, ''),
    'backend': ('#ffffff', INK, ''),
    'external': (INK_A(0.03), INK_A(0.30), ''),
    'optional': (INK_A(0.02), INK_A(0.30), '4,3'),
}

# ── icons ────────────────────────────────────────────────────────────────────
GENERIC = {  # from the skill's icon set (Tabler Icons, MIT)
    'laptop': '<path d="M3 19l18 0" /> <path d="M5 7a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v8a1 1 0 0 1 -1 1h-12a1 1 0 0 1 -1 -1l0 -8" />',
    'cloud': '<path d="M6.657 18c-2.572 0 -4.657 -2.007 -4.657 -4.483c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 1.927 -1.551 3.487 -3.465 3.487h-11.878" />',
}


def icon(name, x, y, size):
    """An icon at (x, y): an official AWS file from icons/, or a generic outline."""
    if name in GENERIC:
        return (f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true" '
                f'fill="none" stroke="{MUTED}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'
                f'{GENERIC[name]}</svg>')
    source = (HERE / 'icons' / f'{name}.svg').read_text()
    view_box = re.search(r'viewBox="([^"]+)"', source).group(1)
    body = source[source.index('>', source.index('<svg')) + 1:source.rindex('</svg>')]
    body = re.sub(r'<title>.*?</title>', '', body, flags=re.S)
    body = re.sub(r'\s(id|xmlns:xlink)="[^"]*"', '', body)
    body = re.sub(r'\s+', ' ', body).strip()
    return f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="{view_box}" aria-hidden="true">{body}</svg>'


# ── primitives ───────────────────────────────────────────────────────────────
def esc(text):
    return html.escape(text, quote=True)


def text(x, y, content, size, color=INK, weight=400, family=SANS, anchor='start', spacing=None, italic=False):
    extra = f' letter-spacing="{spacing}"' if spacing else ''
    extra += ' font-style="italic"' if italic else ''
    return (f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" font-weight="{weight}" '
            f'font-family="{family}" text-anchor="{anchor}"{extra}>{esc(content)}</text>')


def up4(n):
    return int(-(-n // 4) * 4)


def label_width(content):
    return up4(len(content) * LABEL_PX * 0.62 + 16)


def arrow_label(cx, cy, content, color=MUTED, anchor='middle'):
    """An arrow label on its paper mask. `anchor` says which side of (cx) the box grows."""
    w = label_width(content)
    left = {'middle': cx - w // 2, 'start': cx, 'end': cx - w}[anchor]
    return (f'<rect x="{left}" y="{cy - 10}" width="{w}" height="20" rx="2" fill="{PAPER}"/>'
            + text(left + w // 2, cy + 4, content.upper(), LABEL_PX, color, 500, MONO, 'middle', '0.06em'))


def path(d, color=MUTED, dashed=False, marker='arrow', width=1.4):
    dash = ' stroke-dasharray="5,4"' if dashed else ''
    return (f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}"{dash} '
            f'marker-end="url(#{marker})"/>')


def node(x, y, w, h, kind, icon_name, name, lines=(), icon_size=40):
    fill, stroke, dash = KINDS[kind]
    dash_attr = f' stroke-dasharray="{dash}"' if dash else ''
    parts = [
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{PAPER}"/>',
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="1.2"{dash_attr}/>',
        icon(icon_name, x + 16, y + (h - icon_size) // 2, icon_size),
    ]
    text_x = x + 16 + icon_size + 16
    block = NAME_PX + len(lines) * (SUB_PX + 6)
    baseline = y + (h - block) // 2 + NAME_PX - 2
    parts.append(text(text_x, baseline, name, NAME_PX, INK, 600))
    for index, line in enumerate(lines):
        parts.append(text(text_x, baseline + (index + 1) * (SUB_PX + 6), line, SUB_PX, MUTED))
    return '\n'.join(parts)


def zone(x, y, w, h, title, icon_name=None, security=False):
    """A group: a light wash with a 14 px heading on a mask over its top edge."""
    stroke = ACCENT_A(0.55) if security else INK_A(0.16)
    fill = ACCENT_A(0.03) if security else INK_A(0.02)
    dash = ' stroke-dasharray="5,4"' if security else ''
    title_w = up4(len(title) * HEAD_PX * 0.58 + (28 if icon_name else 0) + 16)
    parts = [
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="1"{dash}/>',
        f'<rect x="{x + 16}" y="{y - 12}" width="{title_w}" height="24" rx="4" fill="{PAPER}"/>',
    ]
    tx = x + 24
    if icon_name:
        parts.append(icon(icon_name, tx, y - 10, 20))
        tx += 28
    parts.append(text(tx, y + 5, title, HEAD_PX, ACCENT if security else SOFT, 600))
    return '\n'.join(parts)


def legend(y, width, items):
    """The bottom strip. items: (kind, label) with kind a node kind, 'zone-security' or an arrow."""
    parts = [f'<line x1="40" y1="{y}" x2="{width - 40}" y2="{y}" stroke="{INK_A(0.12)}" stroke-width="1"/>']
    x = 40
    cy = y + 28
    for kind, content in items:
        if kind in KINDS:
            fill, stroke, dash = KINDS[kind]
            dash_attr = f' stroke-dasharray="{dash}"' if dash else ''
            parts.append(f'<rect x="{x}" y="{cy - 8}" width="24" height="16" rx="3" fill="{fill}" stroke="{stroke}" stroke-width="1.2"{dash_attr}/>')
        elif kind == 'zone-security':
            parts.append(f'<rect x="{x}" y="{cy - 8}" width="24" height="16" rx="3" fill="{ACCENT_A(0.03)}" stroke="{ACCENT_A(0.55)}" stroke-dasharray="5,4"/>')
        else:
            color, dashed, marker = {
                'call': (MUTED, False, 'arrow'),
                'return': (MUTED, True, 'arrow'),
                'link': (LINK, False, 'arrow-link'),
                'accent': (ACCENT, False, 'arrow-accent'),
            }[kind]
            parts.append(path(f'M{x},{cy} H{x + 28}', color, dashed, marker))
        parts.append(text(x + 36, cy + 4, content, SUB_PX, MUTED))
        x += 36 + up4(len(content) * SUB_PX * 0.56) + 32
    return '\n'.join(parts)


MARKERS = ''.join(
    f'<marker id="{marker_id}" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">'
    f'<polygon points="0 0, 10 4, 0 8" fill="{color}"/></marker>'
    for marker_id, color in (('arrow', MUTED), ('arrow-accent', ACCENT), ('arrow-link', LINK))
)


def page(slug, title, desc, eyebrow, width, height, body):
    return f'''<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title)}</title>
  <style>
    *, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{ font-family: {SANS}; background: {PAPER}; color: {INK}; padding: 3rem 2rem; }}
    .frame {{ max-width: {width}px; margin: 0 auto; }}
    .eyebrow {{ font-family: {MONO}; font-size: 0.66rem; letter-spacing: 0.18em; text-transform: uppercase; color: {MUTED}; margin-bottom: 0.5rem; }}
    h1 {{ font-family: Georgia, 'Times New Roman', serif; font-size: 2rem; font-weight: 400; margin-bottom: 1.5rem; }}
    .diagram-container {{ width: 100%; overflow-x: auto; }}
    svg {{ width: 100%; min-width: {width}px; display: block; }}
    @media print {{ .diagram-container {{ overflow-x: visible; }} svg {{ min-width: 0; }} }}
  </style>
</head>
<body>
  <div class="frame">
    <p class="eyebrow">{esc(eyebrow)}</p>
    <h1>{esc(title)}</h1>
    <div class="diagram-container">
      <svg viewBox="0 0 {width} {height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="{slug}-title {slug}-desc">
        <title id="{slug}-title">{esc(title)}</title>
        <desc id="{slug}-desc">{esc(desc)}</desc>
        <defs>{MARKERS}</defs>
        <rect width="100%" height="100%" fill="{PAPER}"/>
{body}
      </svg>
    </div>
  </div>
</body>
</html>
'''


# ── 1. architecture ──────────────────────────────────────────────────────────
def architecture():
    # Elbow from Amplify's right edge (x=752, port y) to a service's left edge (x=856, its center).
    def spoke(port, target, via, **style):
        if port == target:
            return path(f'M752,{port} H856', **style)
        turn = -8 if target < port else 8
        return path(f'M752,{port} H{via - 8} Q{via},{port} {via},{port + turn} '
                    f'V{target - turn} Q{via},{target} {via + 8},{target} H856', **style)

    body = [
        # Groups first, then arrows, then nodes.
        zone(40, 72, 352, 400, 'Tu equipo: el navegador', 'Res_User_48_Light'),
        zone(432, 40, 808, 584, 'AWS · us-east-2', 'AWS-Cloud-logo_32'),
        zone(824, 88, 384, 408, 'Rol IAM de mínimo privilegio', 'Arch_AWS-Identity-and-Access-Management_48', security=True),

        # The browser
        path('M200,208 V344'),
        arrow_label(192, 276, 'audio', anchor='end'),
        path('M232,344 V208', dashed=True),
        arrow_label(240, 276, 'texto', anchor='start'),
        path('M216,520 V432', dashed=True),
        arrow_label(228, 492, 'modelo ~300 MB', anchor='start'),

        # Browser → AWS
        path('M360,164 H600 Q608,164 608,172 V280', LINK, marker='arrow-link'),
        arrow_label(520, 148, 'https', LINK),

        # Amplify's server calls the services; Cognito needs no IAM permission.
        spoke(296, 156, 776),  # Bedrock
        spoke(316, 252, 800),  # Polly
        spoke(348, 348, 0),  # DynamoDB
        spoke(368, 444, 800, dashed=True),  # CloudWatch Logs
        spoke(384, 564, 776),  # Cognito

        node(72, 120, 288, 88, 'backend', 'Res_Client_48_Light', 'App web', ['React · TanStack Start', 'Sala, micrófono, informe']),
        node(72, 344, 288, 88, 'focal', 'laptop', 'Whisper small.en', ['Tu voz → texto, aquí', 'Tarjeta gráfica o CPU']),
        node(72, 520, 288, 72, 'external', 'cloud', 'Hugging Face', ['Descarga del modelo']),
        node(464, 280, 288, 112, 'backend', 'Arch_AWS-Amplify_48', 'Amplify Hosting', ['Web + API del servidor', 'Entornos preview y prod.']),
        node(856, 120, 320, 72, 'focal', 'Arch_Amazon-Bedrock_48', 'Amazon Bedrock', ['Claude Haiku 4.5', 'Plan, juicio, informe']),
        node(856, 216, 320, 72, 'backend', 'Arch_Amazon-Polly_48', 'Amazon Polly', ['La voz de Medusa']),
        node(856, 312, 320, 72, 'backend', 'Arch_Amazon-DynamoDB_48', 'Amazon DynamoDB', ['Informes, sesiones y límites']),
        node(856, 408, 320, 72, 'backend', 'Arch_Amazon-CloudWatch_48', 'CloudWatch Logs', ['Registros del servidor']),
        node(856, 528, 320, 72, 'backend', 'Arch_Amazon-Cognito_48', 'Amazon Cognito', ['Cuentas, opcional']),

        legend(656, 1280, [
            ('focal', 'Lo central'),
            ('backend', 'Servicio'),
            ('external', 'Externo'),
            ('zone-security', 'Permisos IAM'),
            ('link', 'HTTPS'),
            ('call', 'Llamada'),
            ('return', 'Respuesta, una vez o registro'),
        ]),
    ]
    return page(
        'architecture', 'Medusa Interviews: arquitectura en AWS',
        'Tu voz se pasa a texto en tu navegador con Whisper; el servidor en Amplify Hosting usa Bedrock para '
        'preguntar, evaluar y escribir el informe, Polly para hablar, DynamoDB y Cognito para guardar, y '
        'CloudWatch para los registros, con un rol IAM de mínimo privilegio.',
        'Arquitectura · Medusa Interviews', 1280, 720, '\n'.join(body))


# ── 2. the candidate's journey ───────────────────────────────────────────────
def journey():
    steps = [
        ('1', 'Prepara', 'backend', [
            'Pegas tu CV y la oferta.',
            'Medusa escribe 5 preguntas',
            'para ese puesto, en vivo.',
            'Mientras, se descarga Whisper',
            '(solo la primera vez).',
        ], [('Arch_Amazon-Bedrock_48', 'Bedrock'), ('cloud', 'Hugging Face')]),
        ('2', 'Entrevista', 'focal', [
            'Medusa pregunta en voz alta.',
            'Respondes hablando en inglés;',
            'Whisper lo pasa a texto en',
            'tu equipo. Medusa evalúa y',
            'repregunta o sigue. × 5',
        ], [('Arch_Amazon-Polly_48', 'Polly'), ('Arch_Amazon-Bedrock_48', 'Bedrock')]),
        ('3', 'Informe', 'backend', [
            'En español, pregunta por',
            'pregunta, escrito en vivo.',
            'Qué hiciste bien, qué',
            'mejorar, cómo decirlo y',
            'qué estudiar en cada una.',
        ], [('Arch_Amazon-Bedrock_48', 'Bedrock')]),
        ('4', 'Guarda', 'optional', [
            'Opcional: creas una cuenta',
            'con tu email y tus informes',
            'quedan guardados. Los',
            'borras cuando quieras.',
        ], [('Arch_Amazon-Cognito_48', 'Cognito'), ('Arch_Amazon-DynamoDB_48', 'DynamoDB')]),
    ]
    width, card_w, gap, top, card_h = 1280, 264, 40, 64, 344
    left = (width - (4 * card_w + 3 * gap)) // 2
    body = []
    for index in range(3):  # arrows between cards, before the cards
        x = left + (index + 1) * card_w + index * gap
        body.append(path(f'M{x},{top + 92} H{x + gap}', ACCENT if index == 0 else MUTED,
                         marker='arrow-accent' if index == 0 else 'arrow'))
    for index, (number, title, kind, lines, services) in enumerate(steps):
        x = left + index * (card_w + gap)
        fill, stroke, dash = KINDS[kind]
        dash_attr = f' stroke-dasharray="{dash}"' if dash else ''
        body.append(f'<rect x="{x}" y="{top}" width="{card_w}" height="{card_h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="1.2"{dash_attr}/>')
        badge_fill = ACCENT if kind == 'focal' else INK
        body.append(f'<rect x="{x + 20}" y="{top + 20}" width="32" height="32" rx="16" fill="{badge_fill}"/>')
        body.append(text(x + 36, top + 41, number, NAME_PX, '#ffffff', 700, SANS, 'middle'))
        body.append(text(x + 64, top + 42, title, 20, INK, 700))
        for line_index, line in enumerate(lines):
            body.append(text(x + 20, top + 88 + line_index * 22, line, 14, MUTED))
        body.append(f'<line x1="{x + 20}" y1="{top + 216}" x2="{x + card_w - 20}" y2="{top + 216}" stroke="{INK_A(0.10)}" stroke-width="1"/>')
        for service_index, (icon_name, service) in enumerate(services):
            sy = top + 236 + service_index * 48
            body.append(icon(icon_name, x + 20, sy, 32))
            body.append(text(x + 64, sy + 21, service, 14, INK, 600))
    body.append(legend(456, width, [
        ('focal', 'El corazón: la entrevista hablada'),
        ('backend', 'Paso'),
        ('optional', 'Opcional'),
    ]))
    return page(
        'journey', 'El recorrido del candidato',
        'Cuatro pasos: preparar la entrevista con el CV y la oferta, responder cinco preguntas en voz alta, '
        'leer el informe en español y, si quiere, guardarlo en una cuenta.',
        'Recorrido · Medusa Interviews', width, 520, '\n'.join(body))


# ── 3. one turn of the interview ─────────────────────────────────────────────
def turn():
    width = 1280
    actors = [  # (center x, icon, name, sublabel)
        (140, 'Res_User_48_Light', 'Tú', 'El candidato'),
        (400, 'Res_Client_48_Light', 'Navegador', 'Sala + Whisper'),
        (660, 'Arch_AWS-Amplify_48', 'Amplify', 'Servidor'),
        (900, 'Arch_Amazon-Bedrock_48', 'Bedrock', 'Claude Haiku 4.5'),
        (1140, 'Arch_Amazon-Polly_48', 'Polly', 'La voz de Medusa'),
    ]
    you, browser, server, bedrock, polly = (actor[0] for actor in actors)
    bottom = 712
    body = []
    for cx, *_ in actors:
        body.append(f'<line x1="{cx}" y1="120" x2="{cx}" y2="{bottom}" stroke="{INK_A(0.22)}" stroke-width="1" stroke-dasharray="3,3"/>')

    # Activation bars: the server is busy while it calls a model.
    for top, height in ((348, 132), (564, 124)):
        body.append(f'<rect x="{server - 4}" y="{top}" width="8" height="{height}" fill="{INK_A(0.06)}" stroke="{MUTED}" stroke-width="0.8"/>')

    # LOOP: while the candidate talks, Whisper transcribes each ~10 s piece.
    frame_x, frame_w = you - 28, 432
    body.append(f'<rect x="{frame_x}" y="144" width="{frame_w}" height="128" rx="4" fill="{INK_A(0.02)}" stroke="{INK_A(0.22)}" stroke-width="1"/>')
    body.append(f'<rect x="{frame_x}" y="144" width="48" height="20" rx="2" fill="{PAPER}" stroke="{INK_A(0.22)}" stroke-width="1"/>')
    body.append(text(frame_x + 24, 158, 'LOOP', LABEL_PX - 2, MUTED, 600, MONO, 'middle', '0.12em'))
    body.append(text(frame_x + 60, 159, '[mientras hablas]', LABEL_PX, MUTED, 400, MONO))

    def message(y, x1, x2, content, kind='call', label_x=None):
        color, dashed, marker = {'call': (MUTED, False, 'arrow'), 'return': (MUTED, True, 'arrow'),
                                 'accent': (ACCENT, False, 'arrow-accent'), 'link': (LINK, False, 'arrow-link')}[kind]
        end = x2 - 8 if x2 > x1 else x2 + 8
        body.append(path(f'M{x1},{y} H{end}', color, dashed, marker))
        body.append(arrow_label(label_x or (x1 + x2) // 2, y - 18, content, color))

    def self_call(y, x, content, kind='call'):
        color, marker = (ACCENT, 'arrow-accent') if kind == 'accent' else (MUTED, 'arrow')
        body.append(path(f'M{x + 4},{y} H{x + 36} Q{x + 44},{y} {x + 44},{y + 8} V{y + 16} '
                         f'Q{x + 44},{y + 24} {x + 36},{y + 24} H{x + 12}', color, marker=marker))
        body.append(arrow_label(x + 56, y + 12, content, color, anchor='start'))

    message(212, you, browser, 'tu respuesta')
    self_call(228, browser, 'whisper: texto')
    message(312, you, browser, 'terminar')
    message(352, browser, server, 'evaluar', 'link')
    message(392, server, bedrock, 'juzgar')
    message(432, bedrock, server, 'juicio json', 'return')
    message(472, server, browser, 'juicio', 'return')
    self_call(500, browser, 'el código decide', 'accent')
    message(568, browser, server, 'texto a voz', 'link')
    message(608, server, polly, 'sintetizar', label_x=780)
    message(644, polly, server, 'audio mp3', 'return', label_x=1020)
    message(680, server, browser, 'medusa habla', 'accent')

    # Actors last, so lifelines start under them.
    for cx, icon_name, name, sub in actors:
        body.append(node(cx - 100, 48, 200, 72, 'backend', icon_name, name, [sub], icon_size=36))

    body.append(legend(744, width, [
        ('call', 'Llamada'),
        ('link', 'HTTPS al servidor'),
        ('return', 'Respuesta'),
        ('accent', 'Lo que decide el turno'),
    ]))
    return page(
        'turn', 'Un turno de la entrevista',
        'Mientras el candidato habla, Whisper transcribe en el navegador; al terminar, el servidor pide el juicio '
        'a Bedrock, el código decide si repreguntar o seguir, y Polly pone la voz de Medusa.',
        'Secuencia · Medusa Interviews', width, 804, '\n'.join(body))


# ── build ────────────────────────────────────────────────────────────────────
def main():
    ok = True
    for slug, build in (('architecture', architecture), ('journey', journey), ('turn', turn)):
        source = HERE / f'{slug}.html'
        source.write_text(build())
        for command in (
            [sys.executable, SKILL / 'scripts/self_check.py', '--offline', source],
            [sys.executable, REPO_SCRIPTS / 'verify-geometry.py', source],
            [sys.executable, SKILL / 'scripts/export_svg.py', source, OUT / f'{slug}.svg', '--system-fonts'],
        ):
            result = subprocess.run([str(part) for part in command], capture_output=True, text=True)
            output = (result.stdout + result.stderr).strip()
            status = 'ok' if result.returncode == 0 else f'FAILED ({result.returncode})'
            print(f'{slug}: {Path(command[1]).name} {status}' + (f'\n{output}' if result.returncode else ''))
            ok &= result.returncode == 0
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
