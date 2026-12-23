# Gera specs/telas/rodada5/README.md (o mapa das telas) e a tabela da seção 8.1 de specs/layout/README.md
# a partir dos .layout.json R5-* de specs/layout/. Uso: python3 gerar-guia.py <raiz do repositório>
import json, glob, os, sys, re
raiz = sys.argv[1]
ORDEM = ['Início', 'Para você', 'Clientes', 'Imóveis', 'Estúdio', 'Página', 'Ajustes', 'Janelas', 'Estados', 'Futuro']
telas = {}
for arq in sorted(glob.glob(f'{raiz}/specs/layout/R5-*.layout.json')):
    d = json.load(open(arq)); nome = d['tela']
    base = re.sub(r'-computador$', '', nome)
    t = telas.setdefault(base, {'grupo': d.get('grupo', ''), 'titulo': re.sub(r'^(Computador|Celular) · ', '', d['titulo']), 'mockup': d.get('mockup', '')})
    modo = 'computador' if nome.endswith('-computador') else 'celular'
    t[modo] = (nome, d['viewport']['largura'], d['viewport']['altura_conteudo'])
def chave(item):
    base, t = item
    g = t['grupo']; i = ORDEM.index(g) if g in ORDEM else len(ORDEM)
    return (i, g, t.get('ordem', 0), base)
itens = sorted(telas.items(), key=chave)
def cel(t, modo, prefixo):
    if modo not in t: return '—'
    n, w, h = t[modo]
    return f'[{w} × {h}]({prefixo}png/{n}.png)'
def tabela(prefixo, com_medidas):
    L = []
    grupo = None
    for base, t in itens:
        if t['grupo'] != grupo:
            grupo = t['grupo']; L.append(f'| **{grupo}** | | | |' + (' |' if com_medidas else ''))
        linha = f"| `{base}` | {t['titulo']} | {cel(t, 'computador', prefixo)} | {cel(t, 'celular', prefixo)} |"
        if com_medidas:
            m = ' · '.join(f"`{t[k][0]}.layout.json`" for k in ('computador', 'celular') if k in t)
            linha += f' {m} |'
        L.append(linha)
    return '\n'.join(L)
json.dump({'n_telas': len(itens), 'n_imagens': sum(('computador' in t) + ('celular' in t) for _, t in itens)}, sys.stdout); print()
open(f'{raiz}/specs/telas/rodada5/_tabela-telas.md', 'w').write(tabela('../../layout/', False) + '\n')
open(f'{raiz}/specs/telas/rodada5/_tabela-layout.md', 'w').write(tabela('', True) + '\n')
