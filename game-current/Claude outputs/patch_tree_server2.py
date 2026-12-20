import io,sys
base=sys.argv[1]
def ed(f,pairs):
    p=base+'/'+f; s=io.open(p,encoding='utf-8').read()
    for o,n in pairs:
        assert s.count(o)==1,(f,o[:80],s.count(o)); s=s.replace(o,n)
    io.open(p,'w',encoding='utf-8',newline='').write(s)
ed('server/server.js',[
 ("  const kings = require('./kings').install(ctx);   // «Цари Армении»: рамки и эмблемы за задания\n",
  "  const kings = require('./kings').install(ctx);   // «Цари Армении»: рамки и эмблемы за задания\n  const market = require('./market').install(ctx);   // рынок за алмазы, конструктор рамок, оформление стола\n"),
 ("    summary: (u) => ({ ...pass.summary(u), ...kings.summary(u) }),","    summary: (u) => ({ ...pass.summary(u), ...kings.summary(u), ...market.summary(u) }),"),
 ("    if (m.gameType === 'classic' || m.gameType === 'city') t.gameType = m.gameType;   // какую мафию играем — выбирает создатель стола",
  "    if (m.gameType === 'classic' || m.gameType === 'city') t.gameType = m.gameType;   // какую мафию играем — выбирает создатель стола\n    t.skin = u.tSkin || 'classic';   // оформление стола создателя"),
 ("    const t = new DurakTable({ id: 'd_' + rid(4),","    const t = new DurakTable({ id: 'd_' + rid(4),"),
])
# skin for durak/blot tables: set right after creation
p=base+'/server/server.js'; s=io.open(p,encoding='utf-8').read()
o="    dtables.set(t.id, t);\n"
assert s.count(o)==2
s=s.replace(o,"    t.skin = u.tSkin || 'classic';   // оформление стола создателя\n    dtables.set(t.id, t);\n")
io.open(p,'w',encoding='utf-8',newline='').write(s)
ed('server/game.js',[("      id: this.id, name: this.name, hostId: this.hostId, max: this.capacity(), locked: !!this.password,",
  "      id: this.id, name: this.name, hostId: this.hostId, max: this.capacity(), locked: !!this.password, skin: this.skin || 'classic',")])
ed('server/durak.js',[("      kind: 'durak', id: this.id, name: this.name, hostId: this.hostId,","      kind: 'durak', id: this.id, name: this.name, hostId: this.hostId, skin: this.skin || 'classic',")])
ed('server/blot.js',[("      kind: 'blot', id: this.id, name: this.name, hostId: this.hostId,","      kind: 'blot', id: this.id, name: this.name, hostId: this.hostId, skin: this.skin || 'classic',")])
print('server2 ok')
