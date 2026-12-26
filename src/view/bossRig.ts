import { Group } from 'three'
import { type Boss, bossState } from '../game/bosses'
import { part } from './equipment'

const ink = 0x170e28
const ivory = 0xfff8d3
const tau = Math.PI * 2

export class BossRig {
  readonly root = new Group()
  private body = new Group()
  private brow = new Group()
  private eyes = new Group()
  private mouth = new Group()
  private aura = new Group()
  private armor: Group[] = []
  private cracks: Group[] = []
  private doors: Group[] = []
  private shield = new Group()
  private hit = 0
  private fear = false
  private time = 0

  constructor(readonly data: Boss) {
    const { shape, base, trim, glow } = data
    const g = this.body
    const box = (y:number, color:number, width:number, height:number, depth:number) =>
      part(g, 'block', color, 0, y, 0, width, height, depth)
    const jewel = (target:Group, x:number, y:number, z:number, r:number, h:number, color:number=glow) =>
      part(target, 'shard', color, x, y, z, r, h, r*.8, true)
    this.root.add(g)
    // Chasis de muro. Los perfiles y adornos de cada criatura se montan por separado.
    const ribbed = shape === 'brick' || shape === 'robot' || shape === 'ice'
    const center = part(g, ribbed ? 'block' : 'rock',base,0,1.31,0,.68,1.21,.34)
    if (!ribbed) center.rotation.y = .12
    box(.17,ink,.68,.15,.39)
    box(.32,trim,.64,.055,.419)
    box(1.55,base,.62,.47,.35)
    box(2.23,base,.58,.22,.33)
    const makePlate = () => {
      const row = new Group()
      g.add(row)
      this.armor.push(row)
      return row
    }
    const studs = (row:Group,y:number,z:number) => {
      for(const x of [-.51,.51]) part(row,'rock',ivory,x,y,z,.054)
    }
    if (shape === 'brick') {
      for (let y=0;y<5;y++) {
        const row = makePlate()
        const h = .46+y*.425
        for(let x=0;x<3;x++) {
          const brick = part(row,'block',y%2?0xa94435:0xd06845,(x-1)*.418,h,.372,.197,.183,.09)
          if(y===1||y===3) brick.position.x+=.028*(x-1)
        }
        if(y%2===0) {
          part(row,'block',trim,0,h-.204,.433,.633,.032,.054)
          studs(row,h-.19,.49)
        }
      }
      for(const x of [-.57,.57]) {
        part(g,'cone',trim,x,2.67,0,.137,.24,.135).rotation.z = -x*.6
        part(g,'block',trim,x,2.18,.36,.15,.153,.144)
      }
    } else if (shape === 'stone') {
      for(let i=0;i<6;i++) {
        const layer = makePlate()
        const s=i%2 ? -1 : 1
        const rock=part(layer,'rock',i%3?base:trim,s*.49,.48+Math.floor(i/2)*.74,.095,.35,.47,.42)
        rock.rotation.set(i*.3, i*.7, s*.24)
        jewel(layer,s*.62,rock.position.y,.33,.083,.21)
      }
      part(g,'rock',trim,0,2.45,.03,.49,.35,.35).rotation.z=.22
      for(const x of [-.59,.59]) part(g,'rock',base,x,.25,.22,.27,.25,.39)
    } else if (shape === 'gem' || shape === 'ice') {
      const ice = shape === 'ice'
      for (let i=0;i<7;i++) {
        const x=(i%2?1:-1)*(.46+i%3*.065)
        const spike=jewel(makePlate(),x,.53+i*.276,.159,.14+i%3*.025,.32+i%2*.12,i%2?glow:trim)
        spike.rotation.z = -x*.64
      }
      for(const x of [-.51,0,.51]){
        const top=jewel(g,x,x===0?2.54:2.43,.17,x===0?.266:.15,x===0?.46:.31,ice?trim:glow)
        top.rotation.z=-x*.84
      }
      if(ice) for (const x of [-.55,-.37,.37,.55]) {
        part(g,'cone',trim,x,2.07,.42,.092,.23,.09).rotation.z=Math.PI+x*.5
      }
      else {
        studs(g,2.26,.437)
        part(g,'block',0xf3b84e,0,2.31,.353,.564,.052,.066)
        jewel(g,0,.69,.454,.211,.28,glow)
      }
    } else if (shape === 'lava') {
      for(let i=0;i<5;i++){
        const plate=makePlate()
        const s=i%2?-1:1
        const lava=part(plate,'rock',i%2?trim:base,s*.53,.56+i*.36,.26,.33,.31,.29)
        lava.rotation.set(i*.36,.22,i*.91)
        jewel(plate,s*.47,lava.position.y-.05,.433,.12,.143,glow)
      }
      for(const x of [-.55,.55]){
        part(g,'cone',0xc84329,x,2.54,.07,.208,.4,.182).rotation.z=-x*.79
        part(g,'cone',0xffd260,x*1.14,2.8,.064,.11,.235,.12,true).rotation.z=-x*.55
      }
      part(g,'rock',0xffb52c,0,.74,.455,.28,.24,.19,true)
    } else if (shape === 'robot') {
      for(const s of [-1,1]){
        const stack = makePlate()
        part(stack,'block',trim,s*.692,1.35,0,.192,.82,.313)
        part(stack,'block',base,s*.688,1.54,.31,.165,.61,.077)
        for(let i=0;i<4;i++) part(stack,'block',glow,s*.687,1.17+i*.21,.406,.098,.032,.024,true)
        part(g,'drum',ink,s*.49,2.39,0,.113,.296)
        part(g,'ball',0xff794a,s*.49,2.72,0,.115,.115,.115,true)
      }
      box(2.29,trim,.58,.14,.42)
      part(g,'ball',glow,0,.79,.446,.317,.257,.126,true)
      const doors = [-1,1].map(s=>{
        const door=new Group()
        part(door,'block',base,0,0,0,.174,.26,.129)
        part(door,'block',trim,0,.021,.131,.15,.216,.031)
        door.position.set(s*.16,.79,.46)
        g.add(door)
        return door
      })
      this.doors=doors
    } else {
      const infinite = shape === 'infinity'
      for(let i=0;i<5;i++){
        const s=i%2 ? -1 : 1
        const segment=makePlate()
        const crystal=jewel(segment,s*(.42+.053*i),.43+i*.42,.2,.17,.34,infinite?([0xff72db,0x6fffed,glow][i%3]):trim)
        crystal.rotation.z=-s*.35
      }
      for(const s of [-1,1]){
        const ring=part(g,'hoop',infinite?glow:trim,.35*s,.85,.39,.347,.33,.218,true)
        ring.rotation.y=.6*s
        jewel(g,s*.53,2.48,.21,.128,.39,infinite ? 0x92f6ff : 0xec8bff).rotation.z=-s*.54
      }
      part(g,'ball',ink,0,.88,.404,.365,.316,.171)
      jewel(g,0,.88,.572,.183,.242,infinite?0xffef99:0xff73cb)
    }
    // Cara superpuesta en el frente, siempre visible entre los adornos.
    part(g,'block',ink,0,1.77,.416,.551,.264,.07)
    g.add(this.eyes,this.brow,this.mouth,this.aura)
    if (['guard','frost','core','orbit','phases'].includes(data.rule)) {
      g.add(this.shield)
      for (const s of [-1,1]) {
        part(this.shield,'block',glow,s*.54,1.42,.51,.027,.75,.029,true).rotation.z=s*.12
        part(this.shield,'shard',glow,s*.53,.67,.53,.077,.154,.07,true)
        part(this.shield,'shard',glow,s*.46,2.14,.53,.09,.156,.065,true)
      }
    }
    for (const s of [-1,1]) {
      part(this.eyes,'ball',ivory,s*.25,0,.482,.207,.133,.05,true)
      part(this.eyes,'ball',ink,s*.25-.046,-.013,.528,.086,.102,.033)
      part(this.eyes,'ball',glow,s*.25-.064,.026,.555,.025,.025,.017,true)
      part(this.brow,'block',trim,s*.25,0,.523,.228,.052,.04).rotation.z=s*.31
    }
    this.eyes.position.y=1.87
    this.brow.position.y=2.015
    this.mouth.position.y=1.44
    part(this.mouth,'ball',ink,0,0,.493,.271,.134,.061)
    part(this.mouth,'ball',0xcb5361,0,-.045,.551,.127,.046,.023)
    for(const s of [-1,1]) part(this.mouth,'cone',ivory,s*.094,.041,.556,.052,.061,.033).rotation.z=Math.PI
    for(let i=0;i<3;i++){
      const crack=new Group()
      for(let j=0;j<4;j++) {
        const line=part(crack,'block',glow,(i-1)*.39+(j%2?.054:0),.43+j*.159+i*.097,.49,.024,.122,.025,true)
        line.rotation.z=(j%2?.61:-.58)*(i%2?-1:1)
      }
      g.add(crack)
      this.cracks.push(crack)
    }
    for(let i=0;i<6;i++){
      const mote=part(this.aura, shape==='space' ? 'rock' : 'shard', glow,0,0,0,.055+i%3*.012,.094,.063,true)
      mote.rotation.z=i*.75
    }
  }

  react(defeat = false) {
    this.hit = 1
    this.fear = defeat
  }

  update(delta:number, state: ReturnType<typeof bossState>, motion:boolean) {
    this.time += delta
    const t=this.time
    const blink=motion && t%2400>2290
    const hit=this.hit
    this.hit=Math.max(0, hit-delta/340)
    const recoil=motion?Math.sin(hit*3.1)*hit:0
    this.body.rotation.y=-.12+(motion?Math.sin(t*.002)*.085:0)-recoil*.35
    this.body.rotation.z=recoil*.085
    this.body.scale.y=1-recoil*.092
    this.eyes.scale.y=blink?.16:state.open?1+hit*.34:.68
    this.brow.position.y=state.open?2.027+hit*.09:1.955
    this.brow.children.forEach((brow,i)=>{brow.rotation.z=(i===0?-1:1)*(this.fear||hit>.3?-.3:!state.open?.48:.31)})
    this.mouth.scale.set(1-hit*.24,this.fear?1.63:state.open?.84+hit*.92:.53,1)
    this.armor.forEach((part,i)=>{part.visible=state.phase===0||i%3>=state.phase||i===0})
    this.cracks.forEach((part,i)=>{part.visible=i<state.phase+(this.fear?1:0)})
    this.doors.forEach((door,i)=>{door.position.x=(i===0?-1:1)*(state.open?.34:.162)})
    this.shield.visible = !state.open
    const swirl = this.data.shape==='space'||this.data.shape==='infinity'
    this.aura.visible=motion || !state.open
    this.aura.children.forEach((mote,i)=>{
      const a=i/6*tau+(motion?t*(state.open?.0012:.003):0)
      const r=(!state.open||swirl)?.84:.72
      mote.position.set(r*Math.cos(a),1.27+.85*Math.sin(a+i*.26),.34+.23*Math.sin(a))
    })
  }
}

