# Chinese Markdown guides -> plain HTML pages that open with a double-click.
import html, json, pathlib, re, shutil
import markdown
root = pathlib.Path(__file__).resolve().parent.parent
src, out = root / 'docs/zh-CN', root / 'output/zh-docs'
shutil.rmtree(out, ignore_errors=True)
(out / '中文文档').mkdir(parents=True); (out / '许可与声明').mkdir()
order = ['项目介绍', '编辑器指南', '发型指南', '参考图拟合指南', '资源包指南', 'Companion指南', 'AI助手与MCP指南', '许可说明', '许可清单译文', '资源包开发指南', '开发者指南']
css = '''body{margin:0;background:#faf8f5;color:#2b2723;font:16px/1.8 "Microsoft YaHei UI","Microsoft YaHei",sans-serif}
main{max-width:820px;margin:0 auto;padding:32px 24px 80px}nav{font-size:14px;border-bottom:1px solid #e3dcd3;padding-bottom:12px;margin-bottom:28px}
nav a{display:inline-block;margin-right:14px}a{color:#a8492b}h1{font-size:30px;line-height:1.35}h2{font-size:22px;margin-top:2.2em}h3{font-size:18px;margin-top:1.8em}
code,kbd{font-family:Consolas,"Microsoft YaHei UI",monospace;font-size:.9em;background:#efe9e1;border-radius:4px;padding:1px 5px}
pre{background:#2b2723;color:#f3ede5;padding:14px 16px;border-radius:8px;overflow-x:auto}pre code{background:none;padding:0}
.t{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #e0d8ce;padding:8px 12px;text-align:left;vertical-align:top}th{background:#f1ebe3}
td:first-child{min-width:9em}blockquote{margin:1.4em 0;padding:8px 18px;background:#f6e9e0;border-left:4px solid #cc785c}'''
def page(name, up):
    text = (src / f'{name}.md').read_text('utf8')
    body = markdown.markdown(text, extensions=['tables', 'fenced_code', 'sane_lists'])
    body = body.replace('<table>', '<div class="t"><table>').replace('</table>', '</table></div>')
    body = re.sub(r'<a href="(https?:[^"]+)"', r'<a href="\1" target="_blank" rel="noreferrer"', body)
    docs, top = ('中文文档/', '') if up else ('', '../')
    nav = f'<a href="{top}使用说明.html">使用说明</a>' + ''.join(f'<a href="{docs}{n}.html">{n}</a>' for n in order)
    title = html.escape(re.match(r'# (.+)', text)[1])
    return f'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{title}</title><style>{css}</style></head><body><main><nav>{nav}</nav>{body}</main></body></html>'
(out / '使用说明.html').write_text(page('使用说明', True), 'utf8')
for n in order: (out / '中文文档' / f'{n}.html').write_text(page(n, False), 'utf8')
for f in ['LICENSE', 'LICENSES.md', 'AUTHORS']:
    shutil.copy(root / f, out / '许可与声明' / (f if '.' in f else f + '.txt'))
(out / '许可与声明' / '中文版修改说明.txt').write_text('''本软件是 Humanoit v1.1.0 的非官方中文整合版（第 ''' + str(json.loads((root / 'package.json').read_text('utf8'))['zhEdition']) + ''' 版）。
官方编辑器：https://humanoit.dev/
原项目：https://github.com/azakhary/humanoit，作者 Avetis Zakharyan，代码使用 MIT 许可证。
本版以原项目提交 8eb6077 为基础，并加入了之后仍能在本机独立运行的一部分官方更新。

修改内容：
1. 增加中文文档，并扩充官方的简体中文界面，默认显示中文，可在设置中切换为英文。界面翻译在显示时进行，项目文件格式与原版相同。
2. 增加 Windows 启动程序，随附 Node.js、Python、NumPy、SciPy 和 Google MediaPipe 特征点模型。
3. 关闭命令行版 Companion 的自动更新。
4. 将提供给 AI 助手的说明、工具描述、状态提示和复制的指令译为中文，工具名、参数和标识保持原样。
5. 许可与鸣谢页面改为中文参考译文，链接的许可证原文未改动。
6. 附带 Humanoit 自有的界面图片。它们不在 MIT 许可范围内，由原作者同意随本整合版提供（见原项目 Issue #47），再用于其他用途需另行取得同意。
7. 去掉了单独下载用的 Companion 安装包，启动程序已经自带 Companion。

翻译和启动程序同样按 MIT 许可证提供。原作者同意使用 Humanoit 的名称、标志和界面图片，但没有参与制作此版本，也不为它提供支持。
第三方组件的许可证见 output/web/licenses、mcp/Dependencies.txt、bin/LICENSE 和 python 文件夹。
''', 'utf-8-sig')
# Every local link must point to a page that exists.
for f in out.rglob('*.html'):
    for link in re.findall(r'href="([^"#:]+)"', f.read_text('utf8')):
        assert (f.parent / link).exists(), (f.name, link)
print('docs ok', len(list(out.rglob('*'))))
