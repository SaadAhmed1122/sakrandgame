"""Builds the code map of src/ in graphify-out/ (graph.json, graph.html, GRAPH_REPORT.md). Needs no AI model.
Run in the project folder: uv tool run --from graphifyy==0.5.6 python scripts/tools/code_map.py"""
import os
from pathlib import Path
from graphify.detect import detect, save_manifest
from graphify.extract import extract
from graphify.build import build_from_json
from graphify.cluster import cluster, score_all
from graphify.analyze import god_nodes, surprising_connections, suggest_questions
from graphify.report import generate
from graphify.export import to_json, to_html
os.chdir(Path(__file__).resolve().parents[2]); Path('graphify-out').mkdir(exist_ok=True)
d = detect(Path('src')); print({k: len(v) for k, v in d['files'].items()}, d['total_words'], 'words, skipped sensitive', len(d.get('skipped_sensitive', [])))
e = extract([Path(f) for f in d['files']['code']], cache_root=Path('.')); e.setdefault('hyperedges', [])
G = build_from_json(e); com = cluster(G); coh = score_all(G, com)
labels = {}
for c, ns in com.items():
    top = sorted(ns, key=lambda n: -G.degree(n))[:2]; labels[c] = ' / '.join(str(G.nodes[n].get('label', n)).strip('.()') for n in top)[:48]
gods, sur = god_nodes(G), surprising_connections(G, com); q = suggest_questions(G, com, labels)
Path('graphify-out/GRAPH_REPORT.md').write_text(generate(G, com, coh, labels, gods, sur, d, {'input': 0, 'output': 0}, 'src', suggested_questions=q))
to_json(G, com, 'graphify-out/graph.json'); save_manifest(d['files'])
if G.number_of_nodes() <= 5000: to_html(G, com, 'graphify-out/graph.html', community_labels=labels)
print(G.number_of_nodes(), 'nodes', G.number_of_edges(), 'edges', len(com), 'communities')
