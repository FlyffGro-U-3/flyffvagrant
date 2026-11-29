import sys,re,json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/flyff-vagrant'))
from extract_reference import convert_sfx_file, find_sfx_texture
from PIL import Image
import shutil, concurrent.futures
from descargar import fetch,ENTRIES
def read(n):
 b=fetch('reference/resource/'+n).read_bytes()
 return b.decode('utf-16' if b[:2] in [b'\xff\xfe',b'\xfe\xff'] else 'latin1')
defs=read('mdlDyna.inc')
fx=dict((id,(f.lower(),snd.lower())) for f,id,snd in re.findall(r'^\s*"([^"]+)"\s+(XI_\w+)\s+MODELTYPE_SFX\s+"([^"]*)"',defs,re.M))
ani=dict((id,f) for f,id in re.findall(r'^\s*"([^"]+)"\s+(MTI_\w+)',defs,re.M))
labels=dict(l.split('\t',1) for l in read('propSkill.txt.txt').splitlines() if '\t' in l)
rows={}
for l in read('propSkill.txt').splitlines():
 c=[s.strip() for s in l.split('\t')]
 if len(c)<5 or not c[1].startswith('SI_'):continue
 name=labels.get(c[2],'?')
 icon=next((s.strip('"') for s in c if '.dds' in s.lower()),'')
 eff=[fx[k] for k in c if k in fx]; motion=next((ani[k] for k in c if k in ani),None)
 rows[name]=(c[1],motion,icon,eff)
# Each entry binds the native skill table's motion, icon, effect and cue together.
JOBS={
'DK':['Cross Strike','Armor Penetrate','Silent Strike','Hawk Attack','Berserk'],
'DW':['Psychic Square','Crucio Spell','Static Ball','Rock Crash','Strongwind'],
'ELF':['Flame Arrow','Piercing Arrow','Poison Arrow','Silent Arrow','Triple shot'],
'DL':['Belial Smashing','Piercing Serpent','Blood Fist','Sonichand','Bgvur Tialbold'],
'MG':['Lightning Strike','Earthquake','Windfield','Fire Master','Earth Divider']}
BASE={
 'DK':['Clean Hit','Keenwheel','Slash','Power Swing','Protection','Guillotine','Special Hit'],
 'DW':['Psychic Bomb','Demonology','Satanology','Stone Spike','Mental Sign','Maximum Crisis','Ice Missile'],
 'ELF':['Auto Shot','Junk Arrow','Aimed Shot','Ice Arrow','Heal Rain','Arrow Rain','Fast Shot'],
 'DL':['Straight Punch','Power Fist','Burst Crack','Baraqijal Esna','Beef Up','Asalraalaikum','Heal'],
 'MG':['Mental Strike','Flame Ball','Fire Strike','Lightingstorm','Water Master','Firebird','Iceshark']}
# Some older table rows leave the cue blank, but include a matching named WAV.
AUDIO={'Clean Hit':'pcskilld-clean hit','Keenwheel':'pcskilld-keenwheel','Slash':'pcskilld-splmash',
 'Protection':'pcskilld-protection','Junk Arrow':'pcskillm_junkarrow02','Straight Punch':'pcskilld-tampinghole',
 'Power Fist':'pcskilll-powerfist','Burst Crack':'pcskilld-burstcrack'}
out=ROOT/'public/flyff-vagrant'
def convert(task):
 cls,i,name=task
 si,motion,icon,effects=rows[name]
 if name in AUDIO:
  effect=effects[0 if name in ['Slash','Keenwheel'] else -1][0]
  wav=AUDIO[name]+'.wav'
 else: effect,wav=next(t for t in reversed(effects) if t[1])
 # The fifth Maximum Crisis layer is the opaque 'Success' lettering.
 if name=='Maximum Crisis':effect='sfx_sklpsymaximumcrisis01'
 path=convert_sfx_file(effect)
 if not path: raise RuntimeError(effect)
 for part in json.loads((out/path).read_text())['parts']:
  for texture in part.get('textures',[]):
   dest=out/texture
   if not dest.exists():
    src=find_sfx_texture(dest.with_suffix('.dds').name)
    if not src: raise FileNotFoundError(texture)
    Image.open(fetch(src)).convert('RGBA').save(dest)
  if part.get('mesh') and not (out/part['mesh']).exists():raise FileNotFoundError(part['mesh'])
 sound=Path(wav).stem
 target='audio/skills/'+wav
 shutil.copyfile(fetch('reference/resource/Sound/'+wav),out/target)
 img=next(k for k in ENTRIES if k.endswith('/'+icon.lower()))
 Image.open(fetch(img)).convert('RGBA').save(out/f'ui/skill-{cls}-{i}.webp',lossless=True)
 return (cls,name,motion,effect,sound,target)
if __name__=='__main__':
 tasks=[(c,i,n) for c,names in JOBS.items() for i,n in enumerate(BASE[c]+names)]
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool: records=list(pool.map(convert,tasks))
 media=json.loads((out/'efectos-audio.json').read_text())
 for _,_,_,fx,s,path in records:
  media['sounds'][s]=path
  if 'efectos/'+fx+'.json' not in media['effects']:media['effects'].append('efectos/'+fx+'.json')
 (out/'efectos-audio.json').write_text(json.dumps(media,indent=2,ensure_ascii=False)+'\n')
 (ROOT/'src/data/finalJobSkills.json').write_text(json.dumps({c:[dict(name=n,motion=m,effect=fx,sound=s) for cls,n,m,fx,s,_ in records if cls==c] for c in JOBS},indent=2)+'\n')
