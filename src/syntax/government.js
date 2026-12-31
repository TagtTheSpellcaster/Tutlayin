// Government: what each verb of the dictionary takes besides its subject. It is the same in every language; the language decides how it is said.
// The dictionary (`transitivity`) is incomplete and in part wrong, so the sentence composer (../compose/) reads this table instead. Pure, no DOM.
//
// The table: a line that is not indented is a frame, the indented lines under it are the ids of its verbs. A frame is
//   object        -  none      ?  optional      !  needed        (be: the verb "be", which takes a predicate)
//   preposition   the phrase the verb asks for besides the object, always optional: "look at", "give to", "talk with"
//   clauses       that: "I know that ..."      want: a verb with the same subject, "I want to eat"
// Verbs whose name has a preposition in it ("feed on", "sneer at") take a direct object. A verb that is not here (the user's own words) may
// have an object and nothing else. To change the frame of a verb move its id; tests/composer.test.mjs checks that every verb is here once.
const TABLE = `
be
    verb.be
-
    verb.die verb.live verb.sleep verb.fall verb.sit verb.stand verb.kneel verb.rest verb.cough verb.cry verb.work verb.fish verb.rain verb.snow verb.flow verb.shine
    settlement.move_in settlement.move_out society.demonstrate verb.stay verb.exist verb.rise war.march_v war.advance_v war.retreat_v war.rally war.regroup war.capitulate
    maritime.tack maritime.jibe maritime.weigh_anchor maritime.dive maritime.drift maritime.founder maritime.wade maritime.surface_v maritime.ebb_v maritime.surge
    maritime.list maritime.pitch craft.cut_stone craft.chisel_stone craft.blow_glass craft.anneal_glass craft.cut_glass craft.crackle craft.throw_the_shuttle
    craft.cut_leather craft.stitch_leather craft.burnish_leather craft.rivet_leather craft.cut_paper craft.comb_hair craft.reel_silk craft.boil_cocoons craft.feed_silkworms
    family.weep family.keep_a_secret family.fetch_water family.braid_hair family.sigh family.linger family.blush family.smile_through_tears magic.shapeshift magic.shimmer_v
    magic.glow magic.flicker magic.fade magic.vanish faith.fast_v faith.invoke_god faith.vigil_v faith.fall_to_knees magic.perish magic.rot_v magic.decay magic.wither
    magic.crumble magic.raise_the_dead magic.curse_the_living magic.wail magic.moan magic.wander magic.mourn_the_dead nature.flit nature.dance nature.twirl nature.bloom
    nature.blossom_v nature.glimmer_v nature.sparkle nature.twinkle nature.murmur nature.jest_v nature.weave_dreams nature.steal_away nature.stomp nature.rumble
    nature.tremble nature.lumber nature.bellow nature.roar nature.thunder_v nature.squat nature.sprawl nature.loom nature.endure_long nature.slumber animal.soar animal.blaze
    animal.smolder animal.brood_v nature.swarm nature.tunnel_v nature.molt_v nature.follow_the_trail nature.buzz_v nature.crawl nature.skitter nature.cluster nature.pupate
    society.roam society.strike_camp society.break_camp society.gallop society.smoke_meat technology.idle technology.crash technology.overheat society.pick_a_lock
    society.sneak society.lie_low society.fence_the_goods society.skulk society.lurk society.counter_offer society.default society.haul_goods society.smuggle_goods
    society.hoard_goods society.corner_the_market action.summon_people action.gather_people action.hesitate action.overeat action.overwork action.oversleep action.overflow
    taboo.shit_v taboo.piss_v taboo.fart_v taboo.swear taboo.fuck_off taboo.piss_off taboo.get_lost taboo.shut_up taboo.drop_dead taboo.pass_away taboo.relieve_oneself
    taboo.cuss taboo.blaspheme taboo.bugger_off taboo.kiss_my_arse taboo.go_fuck_oneself taboo.wank taboo.belch_v taboo.puke_v taboo.spit taboo.ejaculate taboo.masturbate
    society.abdicate society.curtsy space.undock space.leak_v space.accelerate space.decelerate
    taboo.defecate taboo.urinate taboo.menstruate taboo.go_to_the_privy taboo.expose_oneself taboo.strip_naked taboo.go_naked animal.howl animal.growl animal.snarl
    animal.purr animal.whimper animal.hiss animal.prowl animal.bristle animal.hibernate animal.crouch animal.leap animal.lope space.mutate space.hover space.regenerate
    space.divide space.resonate settlement.starve
- about that
    verb.think verb.dream
- against
    society.rebel society.revolt society.conspire
- at
    verb.arrive verb.look verb.shout verb.laugh verb.smile animal.glare
- for
    family.grieve family.yearn faith.atone nature.forage action.hunger settlement.scrounge
- for that,want
    verb.hope
- from
    verb.escape war.withdraw family.part nature.emerge
- on
    society.snitch_v society.grass society.speculate animal.pounce
- over
    verb.jump society.reign_v
- to
    verb.come verb.go verb.return verb.travel verb.walk verb.run verb.swim verb.fly verb.listen society.belong family.send_a_letter faith.pray faith.genuflect faith.bow
    society.migrate action.lie
- with
    verb.fight society.negotiate society.cooperate society.compete war.skirmish_v family.swear_sisterhood abstract.bargain society.haggle society.plead action.talk taboo.copulate
    taboo.fornicate space.merge
?
    verb.drink verb.eat verb.leave verb.enter verb.exit verb.climb verb.cross verb.follow verb.lead verb.stop verb.turn verb.move verb.watch verb.smell verb.ask verb.answer
    verb.call verb.read verb.sing verb.meet verb.help verb.trust verb.marry verb.visit verb.lose verb.open verb.close verb.break verb.pull verb.push verb.draw verb.paint
    verb.grow verb.plant verb.burn verb.dig verb.change verb.attack verb.hurt verb.shoot verb.hide verb.survive verb.wake verb.wash verb.bathe verb.dress verb.undress
    verb.breathe verb.kiss verb.pay verb.hunt verb.farm verb.cook verb.gather verb.freeze verb.melt verb.blow food.boil food.fry food.roast food.bake food.grill food.steam
    food.stew food.smoke food.ferment food.dry food.knead food.serve material.forge material.hammer material.carve material.saw material.grind material.weave material.spin
    material.sew material.weld material.harden material.soften settlement.expand settlement.evacuate clothing.stitch clothing.knit clothing.iron clothing.mend society.govern
    society.invade verb.end war.enlist war.patrol war.signal war.drill war.train war.endure maritime.sail_v maritime.navigate maritime.steer maritime.moor maritime.dock
    maritime.berth maritime.anchor_v maritime.row maritime.paddle maritime.haul maritime.bail maritime.careen maritime.ground maritime.sink maritime.trawl maritime.float
    maritime.sound_v maritime.capsize maritime.drown maritime.heave maritime.roll craft.bend craft.pour craft.season craft.split craft.turn_on_the_wheel craft.decorate
    craft.cool craft.card_v craft.comb craft.felt craft.thread_v craft.reel craft.wind craft.twist craft.crochet craft.hem craft.embroider craft.darn craft.patch
    craft.unravel craft.fray craft.cure craft.quilt family.lament family.hum family.mourn family.bless family.wait family.copy family.sweep family.wed magic.scry magic.divine
    magic.transform magic.levitate magic.brew magic.manifest faith.worship faith.repent faith.chant_v faith.intone faith.purify faith.ascend faith.descend nature.tease
    nature.mock nature.shake nature.awaken animal.circle animal.hatch nature.feed nature.digest nature.spawn nature.colonize society.graze society.herd society.drive
    society.load society.ride society.raid society.pack technology.boot technology.synchronize technology.scan technology.compute technology.process technology.power_down
    technology.power_up technology.shut_down technology.halt technology.buffer_v society.burgle society.cheat society.evade society.flee society.bid society.appraise
    society.weigh society.measure society.count_v society.tally society.import_v society.export_v society.tax action.rule action.obey action.command action.forgive space.refuel space.vent space.settle space.explore
    action.heal action.judge action.accept action.sign action.study action.light action.rewrite action.reread craft.unwind quality.strengthen quality.widen quality.lengthen
    quality.deepen quality.heighten quality.warm quality.darken quality.brighten quality.whiten quality.blacken quality.redden quality.sweeten quality.thicken quality.shorten
    quality.thin quality.tighten quality.lighten quality.clean quality.wet quality.fill quality.empty society.unload taboo.fuck animal.gnaw animal.sniff animal.nuzzle
    settlement.scavenge space.dissolve
? from
    verb.separate verb.buy verb.steal
? in
    society.invest
? that
    verb.hear verb.know verb.see verb.feel verb.understand verb.believe verb.fear magic.prophesy faith.doubt nature.wager_v action.swear space.observe
? that,want
    verb.remember verb.forget verb.learn verb.decide
? to
    verb.teach verb.write war.surrender_v family.read_aloud faith.confess faith.sacrifice faith.convert faith.preach action.retell
? want
    verb.start verb.choose verb.begin action.refuse
? with
    verb.speak verb.trade abstract.barter society.swap society.exchange_v action.share
!
    verb.do verb.have verb.kill verb.make verb.taste verb.touch verb.betray verb.use verb.hold verb.keep verb.untie verb.catch verb.build verb.create verb.repair verb.destroy
    verb.shape verb.defend verb.wound verb.stab verb.strike verb.chase verb.capture verb.rescue verb.cost verb.own food.preserve food.peel food.cut food.chop material.cast
    material.polish material.tan material.crush material.temper settlement.construct settlement.demolish settlement.renovate settlement.found settlement.abandon
    settlement.occupy technology.assemble technology.install technology.operate technology.activate technology.deactivate technology.calibrate technology.encode
    technology.decode technology.manufacture technology.invent clothing.put_on clothing.take_off clothing.unbutton clothing.unfasten clothing.fold clothing.dye
    clothing.bleach weapon.smash weapon.launch weapon.cock weapon.wield weapon.sheathe weapon.unsheathe weapon.brandish society.appoint society.depose society.conquer
    society.ban society.permit society.forbid society.fire society.employ verb.respect verb.name food.to_slice food.to_pickle war.muster_v war.mobilize war.charge war.storm
    war.besiege war.assault_v war.ambush_v war.flank_v war.outflank war.encircle war.rout_v war.fortify war.garrison war.entrench war.plunder_v war.pillage war.sack war.raze
    war.subdue war.repel war.resist war.parry war.slay war.vanquish war.conscript_v war.desert war.breach_v war.reconnoiter war.bombard war.blockade_v war.disarm war.maim
    war.pursue war.overrun war.relieve war.deploy maritime.reef maritime.hoist maritime.lower maritime.furl maritime.unfurl maritime.salvage maritime.board maritime.scuttle
    maritime.harpoon maritime.chart_v maritime.ride_out craft.draw_out craft.upset craft.forge_weld craft.quench craft.anneal craft.case_harden craft.normalize craft.scarf
    craft.punch_v craft.swage_v craft.hone_v craft.sharpen craft.file craft.rivet_v craft.solder craft.braze craft.smelt craft.refine craft.heat_v craft.stoke craft.tin
    craft.plate_v craft.gild craft.engrave craft.etch craft.plane craft.chisel craft.whittle craft.mortise_v craft.dovetail_v craft.glue craft.clamp craft.peg_v craft.nail
    craft.bore craft.rip craft.crosscut craft.square craft.true craft.sand craft.scrape craft.steam_bend craft.laminate craft.fell craft.hew craft.cleave craft.frame
    craft.raise craft.veneer_v craft.varnish craft.stain craft.oil craft.wax craft.quarry_v craft.point craft.plaster_v craft.render craft.daub_v craft.thatch craft.tile
    craft.roof craft.vault_v craft.buttress_v craft.underpin craft.shore_up craft.scaffold_v craft.square_up craft.coil_v craft.pinch craft.wedge craft.slip_v craft.glaze
    craft.burnish_v craft.trim craft.bisque_fire craft.marver_v craft.ret craft.scutch craft.full craft.mordant_v craft.warp_v craft.beat craft.ply craft.braid craft.plait
    craft.knot craft.flay craft.skin craft.flesh craft.skive craft.saddle craft.bridle_v craft.harness craft.tool craft.emboss craft.stamp craft.sole craft.resole
    craft.appliqu_v craft.pin_up family.console family.comfort family.conceal family.veil family.longing_for family.greet family.nurse family.rock family.swaddle family.wring
    family.spread_out magic.conjure magic.summon magic.banish magic.ward_v magic.bind magic.enchant magic.disenchant magic.dispel magic.transmute magic.channel magic.invoke
    magic.evoke magic.attune magic.consecrate magic.curse magic.hex_v magic.bewitch magic.charm_v magic.glamour_v magic.conjure_up magic.ensorcel magic.exorcise magic.petrify
    magic.animate magic.resurrect magic.distill magic.seal magic.unseal magic.unbind faith.adore faith.praise faith.sanctify faith.baptize faith.ordain faith.absolve
    faith.profane faith.desecrate faith.excommunicate faith.venerate faith.revere faith.glorify faith.abjure faith.renounce abstract.tempt abstract.corrupt abstract.torment_v
    abstract.torture abstract.damn abstract.enslave abstract.subjugate abstract.dominate abstract.deceive abstract.ensnare abstract.seduce abstract.lure abstract.collect
    abstract.repossess abstract.brand abstract.scourge abstract.scorch abstract.condemn abstract.sentence abstract.punish magic.bury magic.inter magic.embalm magic.entomb
    magic.cremate magic.haunt magic.possess magic.reanimate magic.drain magic.feed_on magic.lay_to_rest nature.beguile nature.entice nature.delight nature.uproot
    nature.topple nature.pound nature.tower_over animal.hoard animal.covet animal.guard animal.incinerate animal.devour animal.swallow animal.crush_underfoot nature.tend
    nature.excavate nature.sting_v nature.bite nature.consume nature.secrete nature.mark nature.swarm_over nature.infest society.track_v society.water society.milk
    society.shear society.slaughter technology.initialize technology.execute technology.compile technology.allocate technology.deallocate technology.encrypt
    technology.decrypt technology.authenticate technology.route technology.parse technology.probe technology.query_v technology.terminate technology.reset technology.update
    technology.overwrite technology.erase technology.store technology.optimize technology.diagnose technology.fabricate technology.lock technology.unlock technology.align
    technology.target society.lift society.nick society.filch society.snatch society.mug society.swindle society.con society.counterfeit society.fence_v society.smuggle
    society.case society.shadow society.tail society.stake_out society.cover society.bribe_v society.blackmail society.double_cross society.hang society.flog society.arrest
    society.imprison society.invoice society.levy society.fine society.usurp society.dismiss space.terraform action.seek action.protect action.reward action.welcome action.drop action.honor action.miss action.rebuild
    action.undo action.redo action.remake action.retake action.recall action.overburn society.uncover taboo.curse_at taboo.lie_with taboo.insult taboo.spit_on taboo.sneer_at
    taboo.jeer_at taboo.mock_to_one_s_face taboo.call_names taboo.shame_publicly taboo.slander taboo.tell_off taboo.screw taboo.shag taboo.bang taboo.bonk taboo.hump
    taboo.mount taboo.spew taboo.suck taboo.lick taboo.grope taboo.fondle taboo.bugger taboo.take taboo.know_carnally taboo.deflower taboo.violate animal.stalk
    animal.maul animal.wag space.absorb space.assimilate space.dissect space.abduct settlement.contaminate settlement.hotwire settlement.strip settlement.dig_up
    settlement.board_up
! at
    verb.throw nature.hurl
! from
    verb.take verb.receive technology.disconnect society.liberate verb.request war.ransom_v magic.exhume animal.demand technology.retrieve society.rob society.borrow
    action.free settlement.siphon
! on
    verb.put craft.lay magic.inscribe
! that
    verb.imagine verb.find space.discover magic.foretell animal.claim technology.acknowledge society.inform action.warn space.perceive
! to
    verb.give verb.tell verb.show verb.invite verb.carry verb.bring verb.send verb.tie verb.sell clothing.fasten family.confide family.pledge family.give_away faith.offer
    faith.pour_out technology.transmit technology.relay_v society.lend society.owe society.repay society.ship society.refund society.bestow society.grant action.connect
! to that
    verb.say verb.whisper faith.proclaim action.promise
! want
    verb.like verb.love verb.want action.hate action.need
! with
    food.mix war.reinforce craft.alloy craft.inlay craft.join craft.fuse magic.imbue magic.infuse faith.anoint
`;

const OBJECT = Object.freeze({ '-': 'none', '?': 'optional', '!': 'needed' });
const CLAUSES = new Set(['that', 'want']);
function parseFrame(text) {
    if (text === 'be') return Object.freeze({ predicate: true, object: 'none', preposition: null, that: false, want: false });
    const [sign, ...rest] = text.split(/[\s,]+/);
    return Object.freeze({ object: OBJECT[sign], preposition: rest.find(x => !CLAUSES.has(x)) ?? null, that: rest.includes('that'), want: rest.includes('want') });
}
function parseTable(text) {
    const out = [];
    let frame = null;
    for (const line of text.split('\n').filter(l => l.trim())) {
        if (line.startsWith(' ')) for (const id of line.trim().split(/\s+/)) out.push([id, frame]);
        else frame = parseFrame(line.trim());
    }
    return out;
}
export const GOVERNED = Object.freeze(parseTable(TABLE));          // [id, frame], in the order of the table
const FRAMES = new Map(GOVERNED);
const UNKNOWN = parseFrame('?');
export const governmentOf = id => FRAMES.get(id) ?? UNKNOWN;

// Verbs of speech: what is said may be quoted (subordination.js).
const SPEECH = new Set(['verb.say', 'verb.whisper', 'verb.shout', 'action.promise', 'faith.proclaim', 'magic.prophesy']);
export const isSpeech = id => SPEECH.has(id);

// The case a preposition stands for where the language has it. Places have the locative and keep their preposition unless it is "in", "on" or "at".
const CASES = Object.freeze({ to: 'dative', for: 'dative', from: 'ablative', with: 'instrumental', by: 'instrumental', of: 'genitive' });
const PLACES = new Set(['in', 'on', 'at', 'under', 'over', 'above', 'below', 'behind', 'beside', 'between', 'among', 'around', 'through', 'across', 'along', 'inside', 'outside', 'near', 'within', 'beyond', 'in front of']);
export const caseOfPreposition = lemma => CASES[lemma] ?? (PLACES.has(lemma) ? 'locative' : null);
