from pathlib import Path
import json,hashlib,zipfile,shutil,stat,re
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'_site'
if OUT.exists():shutil.rmtree(OUT)
OUT.mkdir()
manifest=json.loads((ROOT/'asset-manifest.json').read_text())
seen=set()
archives=sorted(ROOT.glob('website-*.zip'))
assert archives,'Website archives are missing'
for archive in archives:
 with zipfile.ZipFile(archive) as z:
  for item in z.infolist():
   p=Path(item.filename)
   assert not p.is_absolute() and '..' not in p.parts and not stat.S_ISLNK(item.external_attr>>16),item.filename
   assert item.filename in manifest and item.filename not in seen,item.filename
   data=z.read(item)
   assert hashlib.sha256(data).hexdigest()==manifest[item.filename],item.filename
   target=OUT/p;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data);seen.add(item.filename)
assert seen==set(manifest),'The website package is incomplete'
assert (OUT/'index.html').is_file()
shutil.copy2(ROOT / 'rules.html', OUT / 'rules.html')
# The tracker toolbar lives in the verified archive.
toolbar = OUT / 'pokedices' / 'tracker-ui.js'
source = toolbar.read_text()
formats_button = """${pdButton('home','Formats')}"""
assert source.count(formats_button) == 1, "Advanced toolbar changed"
rules_link = '<a class="btn btn--sm" href="rules.html" target="_blank" rel="noopener">Rules</a>'
toolbar.write_text(source.replace(formats_button, formats_button + ' ' + rules_link))
# Keep the evolution access rule independent of card catalogue refreshes.
shutil.copy2(ROOT / 'evolution-access.js', OUT / 'evolution-access.js')
for relative in ['tracker.html', 'pokedices/app.js']:
 target = OUT / relative
 source = target.read_text()
 marker = '<script src="evolution-dice.js'
 assert source.count(marker) == 1, 'Evolution script order changed'
 closing = r'<\/script>' if relative.endswith('app.js') else '</script>'
 source = source.replace(marker, '<script src="evolution-access.js">' + closing + marker)
 target.write_text(source)
# Display a disabled old starter choice and a clear correction message,
# retaining its saved moves and dice until the trainer chooses a legal root.
for relative in ['pokedices/bridge.js', 'pokedices/app.js']:
 target = OUT / relative
 source = target.read_text()
 old = "Y('h2',{children:load.label}),"
 assert source.count(old) == 1, 'Advanced loadout heading changed'
 source = source.replace(old, old + "load.starterError&&Y('p',{class:'small',role:'alert',children:load.starterError}),")
 old = "load.options.map(name=>Y('option',{value:name,children:window.PlakoroDiceBridge.pokemonLabel?.(name)||name},name))"
 assert source.count(old) == 1, 'Advanced loadout choices changed'
 source = source.replace(old, "load.options.map(name=>Y('option',{value:name,disabled:name===load.restrictedStarter,children:(window.PlakoroDiceBridge.pokemonLabel?.(name)||name)+(name===load.restrictedStarter?' · Requires Evolve':'')},name))")
 target.write_text(source)
# A separate entry point keeps Stream battles/loadouts independent of Advanced.
for name in ['stream-bootstrap.js', 'stream-basic.js', 'stream-tracker.js', 'stream-tracker.css', 'battle-animations.js', 'battle-animations.css']:
 shutil.copy2(ROOT / name, OUT / name)
for relative in ['tracker.html', 'pokedices/app.js']:
 target = OUT / relative
 source = target.read_text()
 closing = r'<\/script>' if relative.endswith('app.js') else '</script>'
 marker = '<script src="data.js">'
 assert source.count(marker) == 1, 'Tracker bootstrap changed'
 source = source.replace(marker, '<script src="stream-bootstrap.js">' + closing + marker)
 marker = '<script src="pokedices/tracker-ui.js'
 assert source.count(marker) == 1, 'Basic handler capture order changed'
 source = source.replace(marker, '<script src="stream-basic.js">' + closing + marker)
 marker = '</body></html>'
 assert source.count(marker) == 1, 'Tracker closing document changed'
 source = source.replace(marker, '<script src="stream-tracker.js">' + closing + '<script src="battle-animations.js">' + closing + marker)
 source = source.replace('</head>', '<link rel="stylesheet" href="stream-tracker.css"><link rel="stylesheet" href="battle-animations.css"></head>')
 target.write_text(source)
for relative in ['domain.js', 'pokedices/tracker-ui.js', 'pokedices/tracker-menus.js', 'pokedices/tracker-formats.js', 'pokedices/tracker-library.js']:
 target = OUT / relative
 target.write_text(re.sub(r"'plakoro-advanced-[^']+'", lambda m: 'trackerStorageKey(' + m[0] + ')', target.read_text()))
for relative in ['pokedices/bridge.js', 'pokedices/app.js']:
 target = OUT / relative
 source = target.read_text()
 old = "['random','Random']].map(([v,label])"
 assert source.count(old) == 1, 'League first-trainer choices changed'
 source = source.replace(old, "['random','Random']].filter(([v])=>!/\\/stream\\.html$/.test(location.pathname)||v!=='random').map(([v,label])")
 target.write_text(source)
index = (OUT / 'index.html').read_text().replace('Plakoro Advanced Battle Tracker', 'Plakoro Stream Tracker')
index = index.replace('Advanced Plakoro battle tracker with shared-device turns, Legacy and League formats, customizable dice and offline cards.', 'Physical-dice Plakoro Stream Tracker with Basic tracker choices, shared-device turns, Legacy and League formats.')
(OUT / 'stream.html').write_text(index)
print(f'Verified and built {len(seen)} website files plus Stream Tracker.')
