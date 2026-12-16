import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
parts = ['/* GENERAT AUTOMAT – nu editați aici: modificați comun/config.js sau server/nucleu.gs și rulați tools/build_server.py */\n']
import re
cfg = open(R + 'comun/config.js', encoding='utf8').read()
cfg = re.sub(r'\n  /\*\* descrierea din lista.*?\n(?=  [a-z/])', '\n', cfg, flags=re.S)
cfg = re.sub(r'\n  descrieri:.*', '', cfg)
cfg = re.sub(r'\n  realizate:.*', '', cfg)
parts.append(cfg)
parts.append(open(R + 'server/nucleu.gs', encoding='utf8').read())
open(R + 'server/Code.gs', 'w', encoding='utf8').write('\n'.join(parts))
print('ok')
