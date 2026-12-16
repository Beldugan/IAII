import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
parts = ['/* GENERAT AUTOMAT – nu editați aici: modificați comun/config.js sau server/nucleu.gs și rulați tools/build_server.py */\n']
parts.append(open(R + 'comun/config.js', encoding='utf8').read())
parts.append(open(R + 'server/nucleu.gs', encoding='utf8').read())
open(R + 'server/Code.gs', 'w', encoding='utf8').write('\n'.join(parts))
print('ok')
