import { PEOPLE, TRAIT_LABEL, TRAIT_SIGHT, type PersonData } from './data/people';
import { ROOMS, SLOT_NAMES } from './data/rooms';
import { SECRETS } from './data/secrets';
import { BODY_SLIPS, SLIPS } from './data/slips';
import { TEXT } from './data/texts';
import type { PersonId, RoomId } from './types';

/**
 * 英語の台本。日本語と同じ約束を守る。
 * - 人間は数字を言わず、AI だけが妙に正確（talkAI）
 * - 性別の代名詞で犯人を絞らせない（影の証言は it / whoever で語る）
 * - [[急所]] と 【痕跡】 と {変数} は日本語版と同じ役割
 */
type PersonText = Omit<PersonData, 'id' | 'age' | 'traits'>;
const people: Record<PersonId, PersonText> = {
  soichi: {
    name: 'Soichi Kurotsubaki', short: 'Soichi', role: 'Eldest son, company president',
    trace: 'Cigar ash',
    intro: 'The eldest son, playing head of the family. Gets louder whenever the company comes up.',
    alibi: 'At {T}? [[I was {A}.]] Do you have a problem with that?',
    truths: [
      '[[At {t}, I was {R}.]] A president’s time is expensive, you know.',
      'Don’t make me repeat myself. [[{t}, {R}.]] That is all.',
      'Doubt yourself before you doubt me. [[At {t} I was {R}.]]',
    ],
    cover: 'I swallowed my pride and confessed! [[At {T} I was {R}, {S}]], and that’s all there is to it!',
    slipConfess: '...I was bluffing. I wasn’t there, and I didn’t want anyone to know.',
    exposed: 'You...! Not in front of the staff, fine, but in front of my own family!',
    dealOffer: 'W-wait. Lower your voice. ...Thirty percent. I’ll pay. I’ll pay, so keep quiet.',
    dealOfferAI: 'Wait. Thirty percent of my share. That is the sum at which your gain and my loss balance exactly.',
    dealThanks: '...I don’t dislike people who can see reason. You have my vote.',
    witness: '...One more thing. I saw a shadow on the study’s paper door. {X}',
    miss: ['Rubbish. Come back when you have something.', 'You think that corners a president?'],
    talk: [
      'The company is doing well. I said it’s doing well. Don’t make me say it twice.',
      'This incense stings the eyes. ...I am not crying.',
      'My father’s hands were cold right to the end. They always were.',
    ],
    talkAI: [
      'The company is doing well. 103.7 percent, year on year. ...What? Is it wrong to use numbers?',
      'The incense? I have confirmed the particles. ...Ah. “It stings the eyes.” That was the phrase.',
      'At our last handshake, Father’s hand was thirty-four degrees. A temperature one ought to call sad.',
    ],
    protest: 'How dare you! You’re holding the proof of where I was at that hour yourself!',
    counter: 'This is a farce. The killer is {Z}. At {T}, [[I saw them go into the study]]!',
    farewell: 'Playing the president was... not so bad. Nobody ever listened to me all the way to the end.',
  },
  hisako: {
    name: 'Hisako Kurotsubaki', short: 'Hisako', role: 'Third wife, now widow',
    trace: 'Scent of sandalwood',
    intro: 'The third wife. Uses tears and smiles as the occasion demands.',
    alibi: 'At {T}? [[I was {A}.]] I would never lie to you, dear.',
    truths: [
      '[[At {t}, I was {R}.]] All alone, listening to the night.',
      'My, what a frightening face. [[At {t} I was {R}.]] Nothing more.',
      '[[At {t}? I was {R}.]] Oh yes, I remember it very well.',
    ],
    cover: 'But I’ve already told you, haven’t I? [[At {T} I was {R}, {S}.]] It shames a woman to repeat it.',
    slipConfess: '...Forgive me. I wasn’t there. I simply couldn’t bring myself to say so.',
    exposed: 'Oh... how cruel you are. You needn’t have said it quite so loudly.',
    dealOffer: 'Listen... I’ll give you thirty percent. So let that little matter drift off with the smoke?',
    dealOfferAI: 'Listen, I’ll give you thirty percent. It is the smallest sum for which you would choose silence.',
    dealThanks: 'Mm. Good child. I’ll be on your side.',
    witness: 'Now that I think of it, there was a shadow on the study’s paper door... {X}',
    miss: ['Oh, how adorable.', 'And... is that all?'],
    talk: [
      'My sash is so tight. I’ve had to retie it again and again tonight.',
      'He left everything on his plate, that man. Everything but my miso soup.',
      'Am I sad? ...Half of me is relieved, if you must know.',
    ],
    talkAI: [
      'The pressure of my sash is constant. It has not felt tight once since morning.',
      'I made him miso soup 1,095 times. The taste should have been identical each time.',
      'I am sad. For exactly as long as everyone else’s faces are.',
    ],
    protest: 'Oh, don’t. The trace I left at that hour is right there in your hands, isn’t it?',
    counter: 'You’re wrong. It was {Z} who killed him. At {T}, [[I saw them enter the study]].',
    farewell: 'And I practised crying so very much. ...That one just now. Was it any good?',
  },
  renji: {
    name: 'Renji Kurotsubaki', short: 'Renji', role: 'Second son, unemployed',
    trace: 'Racetrack matches',
    intro: 'Disowned and taken back four times. The more he jokes, the deeper the trouble he’s in.',
    alibi: '{T}? Uh, [[I was {A}.]] Swear to God.',
    truths: [
      '[[At {t} I was {R}]], spacing out. My one true talent, right?',
      'Yeah, yeah, [[at {t} I was {R}.]] I’d put money on it.',
      '[[{t}? {R}, man.]] Quit looking at me like that.',
    ],
    cover: 'I already told you! [[At {T} I was {R}, {S}!]]',
    slipConfess: '...My bad. I talked like I saw it, but I wasn’t there, okay?',
    exposed: 'Hey, hey, hey! Don’t say it! Don’t say that in front of everybody!',
    dealOffer: 'Please! Thirty percent! ...Would twenty do? No? Fine. Thirty, just take it!',
    dealOfferAI: 'Please, thirty percent. At twenty you’d refuse. At forty I’d lose out. Therefore, thirty.',
    dealThanks: 'I owe you one! I’m betting on you. This time I’ll win.',
    witness: 'Oh, right. The shadow on the study door. I kinda saw it. {X}',
    miss: ['Aaand that’s a loser. Tear up your ticket.', 'Whoa, that’s one hell of a long shot.'],
    talk: [
      'Dad’s not smiling in the funeral photo. Well, no wonder. I took it.',
      'Man, I’m starving... What, disrespectful? A stomach’s a stomach.',
      'I got yelled at as a kid for carving my height into that pillar. It’s still there, you know.',
    ],
    talkAI: [
      'Dad’s not smiling in the photo, huh. I remember the day I took it. ...All of it.',
      'Man, I’m starving. ...Was that the right moment to say it?',
      'The height marks on the pillar? Sure. 112.4 centimetres. Takes you back... right?',
    ],
    protest: 'What!? You’re the one holding the proof of where I was!',
    counter: 'Hold on! It was {Z}! At {T}, [[I saw them go into the study]]!',
    farewell: 'Hey... when you throw away a losing ticket, what does that feel like?',
  },
  chiyo: {
    name: 'Chiyo Kurotsubaki', short: 'Chiyo', role: 'Genzo’s younger sister',
    trace: 'Round cane marks',
    intro: 'The living memory of the house. Nobody pretends to forget better than she does.',
    alibi: '{T}, is it? [[I was {A}]], dearie. Would you doubt an old woman?',
    truths: [
      '[[I was {R} at {t}.]] My knees were giving me trouble.',
      'Me? [[At {t} I was {R}.]] My ears are going, but not my head.',
      'Let me see... yes, [[at {t} I was {R}.]] No mistake about it.',
    ],
    cover: 'Making an old woman say it twice? [[At {T} I was {R}, {S}]], and that’s that.',
    slipConfess: '...I was putting on airs. Truth is, I was never there.',
    exposed: 'Oh, the shame of it. At my age, disgraced in the family parlour.',
    dealOffer: '...Child. Thirty percent. Take it with you to the grave.',
    dealOfferAI: 'Child, thirty percent. By my remaining years, seventy is sufficient, you see.',
    dealThanks: 'There’s a good child. This old woman’s vote is yours.',
    witness: 'That’s right, there was a shadow on the study’s paper door. {X}',
    miss: ['Ho ho. You’re green yet.', 'Save the sleep-talking for your futon.'],
    talk: [
      'My brother threw my doll in the river when we were small. I still haven’t forgiven him.',
      'Thin, these cushions. Let an old woman complain once more before she goes.',
      'Pour me some tea. ...Oh, have I had some? Never mind. Pour.',
    ],
    talkAI: [
      'My brother threw my doll in the river. Sixty-eight years and four months ago, it was.',
      'The cushions are thin. Everyone says they are thin, so thin they must be.',
      'I drank tea at 8:42 PM. Forgetful? ...Ah, yes. I am. I do forget.',
    ],
    protest: 'Don’t talk nonsense. You’ve got my tracks right there in your pocket.',
    counter: 'It wasn’t me. It was {Z}. At {T}, [[I saw them go into the study]].',
    farewell: 'Forgetting... how is it done? I never did work it out.',
  },
  hina: {
    name: 'Hina Kurotsubaki', short: 'Hina', role: 'Granddaughter, streamer',
    trace: 'Black nail tip',
    intro: 'Soichi’s daughter. On her phone even at a wake. Looks like she isn’t watching. She is.',
    alibi: '{T}? [[I was {A}.]] Wait, what, you think I did it?',
    truths: [
      '[[{t}, {R}.]] Only place with signal. Okay bye.',
      'Huh? [[At {t} I was {R}.]] Ugh.',
      '[[{t}? {R}.]] Like, why do you even care?',
    ],
    cover: 'I literally told you! [[At {T} I was {R}, {S}!]]',
    slipConfess: '...Sorry, I made that up. I wasn’t actually there.',
    exposed: 'Worst. Ever. Nobody recorded that, right? Right!?',
    dealOffer: 'Wait wait wait. You can have thirty percent. Just cut that part. Please.',
    dealOfferAI: 'You can have thirty percent. Cut that part. ...Chance you refuse is, like, eight percent.',
    dealThanks: 'Thanks. ...I don’t forget stuff like that, y’know.',
    witness: 'Btw, there was a shadow on the study door. {X}',
    miss: ['Um, weak.', 'If I clip that, you’re so cancelled.'],
    talk: [
      'Apparently Gramps watched every single stream of mine. ...He could’ve said so.',
      'I’ve redone my mascara so many times. It’s the smoke. It’s the SMOKE.',
      'My stomach growled. Did you hear that? You didn’t hear that.',
    ],
    talkAI: [
      'Gramps watched all my streams. Average viewer retention, 100 percent.',
      'Mascara? It won’t come off. I mean, it hasn’t run even once.',
      'Everyone’s stomach growls, huh. ...Mine? Should I make it do that?',
    ],
    protest: 'What!? You’ve literally got proof of where I was!',
    counter: 'It wasn’t me! It’s {Z}! At {T}, [[I saw them go into the study]]!',
    farewell: 'Hey, forget the like count. ...“Lonely.” You can’t count that one, can you.',
  },
  makabe: {
    name: 'Rihito Makabe', short: 'Makabe', role: 'Family lawyer, adopted',
    trace: 'Blue ink stain',
    intro: 'Executor of the will. So short on human warmth that everyone suspects him first.',
    alibi: 'At {T}, [[I was {A}.]] You may put that on record.',
    truths: [
      '[[At {t}, I was {R}.]] Please record that as testimony.',
      'I will state only the facts. [[{t}, {R}.]] That is all.',
      '[[At {t} I was {R}.]] I will refrain from comment.',
    ],
    cover: 'I do not retract my confession. [[At {T} I was {R}, {S}.]] A statement against my own interest.',
    slipConfess: '...A correction. I was not present.',
    exposed: '...I would like to object. I find that I cannot.',
    dealOffer: 'Let us settle. Thirty percent. ...Please. I’ll lose my profession.',
    dealOfferAI: 'Let us settle. Thirty percent. It equals the expected value of going to trial.',
    dealThanks: 'We have an agreement. ...Thank you. Truly.',
    witness: 'A supplementary statement. There was a shadow on the study’s paper door. {X}',
    miss: ['Overruled.', 'That is inadmissible.'],
    talk: [
      'I know the statute books by heart, but I couldn’t write the eulogy. I sat up for days.',
      '...My socks don’t match. Please don’t tell anyone.',
      'He praised me only once. He said I had beautiful handwriting.',
    ],
    talkAI: [
      'The eulogy was finished at once. Does it usually take people longer?',
      'My left and right socks match. There was no need to check.',
      'He praised me one hundred and twelve times. Each made me happy in equal measure.',
    ],
    protest: 'Your logic has collapsed. The evidence of my whereabouts is in your own hand.',
    counter: 'Cross-examination. The culprit is {Z}. At {T}, [[I witnessed them enter the study]].',
    farewell: 'I have no objection... to the verdict. Only, just once, I wanted to be wrong.',
  },
  haitani: {
    name: 'Saku Haitani', short: 'Haitani', role: 'Butler, adopted',
    trace: 'White glove thread',
    intro: 'Forty years in service. Keeps the keys to the house, and everyone’s weakness.',
    alibi: 'At {T}? [[I was {A}.]] There can be no mistake.',
    truths: [
      '[[At {t} I was {R}]], in attendance. As always.',
      '[[At {t}, {R}.]] The dust was quite dreadful.',
      '[[I was {R} at {t}.]] You may scold me later.',
    ],
    cover: 'It is as I confessed. [[At {T} I was {R}, {S}.]] I make no excuse.',
    slipConfess: '...My deepest apologies. I was not in attendance.',
    exposed: 'Forty years... For forty years I believed I could keep it hidden.',
    dealOffer: 'Thirty percent, I beg you. ...At the master’s grave, at least, let me still be his butler.',
    dealOfferAI: 'Thirty percent, if you please. It is the smallest sum that will satisfy you.',
    dealThanks: 'I shall not forget this kindness. My vote is yours.',
    witness: 'If I may. There was a shadow upon the study’s paper door. {X}',
    miss: ['You jest.', 'Do mind your step.'],
    talk: [
      'I poured tea for two again. One for the master. ...Habit, I suppose.',
      'My back aches. Forty years of polishing the same corridor.',
      'The master hated carrots. At his age, he still pushed them to the edge of the plate.',
    ],
    talkAI: [
      'I poured tea for one only. The master will not be drinking any more.',
      'I have wiped the corridor 146,000 times. No part of me aches.',
      'The master hated carrots. The reason is in the data... no. I would not know.',
    ],
    protest: 'You must be joking. The trace I left at that hour is in your own keeping.',
    counter: 'With respect. The culprit is {Z}. At {T}, [[I saw them enter the study]].',
    farewell: 'The tea has gone cold. ...Going cold. Is that what it is to be lonely?',
  },
};

const rooms: Record<RoomId, { name: string; within: string; activity: string; empty?: { name: string; text: string } }> = {
  study: { name: 'Study', within: 'in the study', activity: 'in the study, looking for a book' },
  own: { name: 'Own room', within: 'in my room', activity: 'in my room, lying down' },
  butsuma: {
    name: 'Altar room', within: 'in the altar room', activity: 'in the altar room, praying',
    empty: { name: 'Time-lapse photo', text: 'From a camera fixed on the altar room. In the frame taken at {T}, there is no one.' },
  },
  kitchen: {
    name: 'Kitchen', within: 'in the kitchen', activity: 'in the kitchen, getting some water',
    empty: { name: 'Wet floor', text: 'The kitchen floor was waxed just before {T}. Until it dried, not one footprint.' },
  },
  kura: {
    name: 'Storehouse', within: 'in the storehouse', activity: 'in the storehouse, admiring the antiques',
    empty: { name: 'Lock record', text: 'Log of the storehouse’s electronic lock. Around {T}, the door never opened.' },
  },
  garden: {
    name: 'Garden', within: 'out in the garden', activity: 'out in the garden, cooling my head',
    empty: { name: 'Undisturbed mud', text: 'The garden was mud, right up to the eaves. On the {T} rounds, there were no footprints.' },
  },
  hanare: {
    name: 'Annex', within: 'in the annex', activity: 'in the annex, reading an old book',
    empty: { name: 'Dust in the passage', text: 'Thick dust on the passage to the annex. Around {T}, nobody set foot in it.' },
  },
  kyakuma: {
    name: 'Guest room', within: 'in the guest room', activity: 'in the guest room, having a drink',
    empty: { name: 'Barred from outside', text: 'At {T} the guest room was barred from the outside. No one could have been in there.' },
  },
  garage: {
    name: 'Garage', within: 'in the garage', activity: 'in the garage, looking at the car',
    empty: { name: 'Fallen shutter', text: 'The garage shutter broke and stayed down. At {T}, no one could get in or out.' },
  },
  bath: {
    name: 'Bathhouse', within: 'in the bathhouse', activity: 'in the bathhouse, washing my face',
    empty: { name: 'Paper seal', text: 'The bathhouse door was sealed for repairs. At {T} the seal was still unbroken.' },
  },
  attic: {
    name: 'Attic', within: 'up in the attic', activity: 'up in the attic, looking for old photos',
    empty: { name: 'Missing ladder', text: 'At {T} the attic ladder had been put away in the shed. Nobody could get up there.' },
  },
  chashitsu: {
    name: 'Tea room', within: 'in the tea room', activity: 'in the tea room, calming my nerves',
    empty: { name: 'Unbroken spiderweb', text: 'A web across the tea room’s entrance. Even after {T}, it was still whole.' },
  },
  cellar: {
    name: 'Wine cellar', within: 'down in the cellar', activity: 'down in the cellar, choosing a bottle',
    empty: { name: 'Low-oxygen sign', text: 'The cellar was sealed off for lack of oxygen. No record of the door opening at {T}.' },
  },
};

const slots = ['9:00 PM', '9:30 PM', '10:00 PM', '10:30 PM', '11:00 PM', '11:30 PM', 'midnight', '12:30 AM', '1:00 AM'];

const secrets: Record<string, { label: string; card: { name: string; text: string }; confession: [string, string] }> = {
  'soichi-ledger': {
    label: 'covering up embezzlement',
    card: { name: 'Ash-covered ledger', text: 'A ledger in the storehouse, altered at {T}. Between the pages, still warm: 【cigar ash】.' },
    confession: [
      '...The company was short. Two hundred million yen. I doctored the books in the storehouse to hide it.',
      'A president who embezzles. It isn’t even a good joke. But I did not kill my father!',
    ],
  },
  'soichi-forge': {
    label: 'forging the will',
    card: { name: 'Signature practice', text: 'A hundred sheets in the annex, copying the dead man’s signature. Stamped at {T}. Beside them, 【cigar ash】.' },
    confession: [
      '...I tried to rewrite the will. I practised my father’s handwriting a hundred times.',
      'A hundred times, and it never once looked like his. ...And I’m his son.',
    ],
  },
  'hisako-affair': {
    label: 'meeting the gardener',
    card: { name: 'Two umbrellas', text: 'Signs of two people under the garden arbour, in the rain at {T}. On the wet post, 【a scent of sandalwood】.' },
    confession: [
      '...I was with him. The gardener. Only on rainy nights. That was our promise.',
      'At the very hour my husband died. ...Go on, laugh.',
    ],
  },
  'hisako-insurance': {
    label: 'hiding an insurance policy',
    card: { name: 'The third policy', text: 'A life insurance policy hidden in an attic trunk. Unsealed at {T}, with 【a scent of sandalwood】.' },
    confession: [
      '...I took out three policies without telling my husband. The papers were in the attic.',
      'Did I want him dead? ...Only on the days I signed.',
    ],
  },
  'renji-debt': {
    label: 'begging a debt collector',
    card: { name: 'Bloodstained IOU', text: 'An IOU for eighty million yen in the garage, date-stamped {T}. On the floor, snapped 【racetrack matches】.' },
    confession: [
      '...It’s debt. Eighty million. I was on my knees to a collector in the garage.',
      'I told him I could pay once the old man died. Right while... while it was happening.',
    ],
  },
  'renji-fake': {
    label: 'swapping the scroll for a fake',
    card: { name: 'Forged scroll', text: 'The guest room scroll is a fake. The dust says it was swapped at {T}. In the alcove, 【racetrack matches】.' },
    confession: [
      '...The scroll’s a fake. I sold the real one. Swapped it last night.',
      'I think Dad knew. He knew, and he never said a word.',
    ],
  },
  'chiyo-child': {
    label: 'mourning a hidden child',
    card: { name: 'Nameless tablet', text: 'A memorial tablet with no name, behind the altar. Water offered at {T}. On the matting, 【round cane marks】.' },
    confession: [
      '...A child I bore sixty years ago. A disgrace to the family. They wouldn’t even let me name it.',
      'I prayed there every night. That child mattered more to me than my brother’s last breath.',
    ],
  },
  'chiyo-sake': {
    label: 'selling off the vintage sake',
    card: { name: 'Empty vintage bottles', text: 'The cellar’s finest bottles, empty. A shipping tag marked {T}. In the damp earth, 【round cane marks】.' },
    confession: [
      '...I’ve been selling the old sake from the cellar. Ten years or so.',
      'A pension won’t even cover the deposit on a nursing home. Go ahead and laugh.',
    ],
  },
  'hina-leak': {
    label: 'leaking secrets on stream',
    card: { name: 'Streaming tripod', text: 'A tripod in the bathhouse. A stream begun at {T}: “My Rich Family’s Dark Side.” In the drain, 【a black nail tip】.' },
    confession: [
      '...I was streaming on a burner account. Family secrets, for money.',
      'Most viewers I’ve ever had. At the exact time Gramps died. ...I’m the worst.',
    ],
  },
  'hina-expelled': {
    label: 'burning an expulsion letter',
    card: { name: 'Charred expulsion letter', text: 'A burnt university expulsion letter in the kitchen sink. Fire alarm at {T}. In the ashes, 【a black nail tip】.' },
    confession: [
      '...I already got kicked out of uni. I burned the letter in the kitchen.',
      'Three years of tuition. Gramps gave it to me, and I spent all of it.',
    ],
  },
  'makabe-license': {
    label: 'hiding a lapsed licence',
    card: { name: 'Expired law licence', text: 'A lawyer’s card, three years expired, in the tea room hearth. On the {T} charcoal, a drip of 【blue ink】.' },
    confession: [
      '...I am not a lawyer. My licence lapsed three years ago.',
      'He knew. He knew, and he let me go on calling myself one.',
    ],
  },
  'makabe-double': {
    label: 'selling the land twice',
    card: { name: 'Two sale contracts', text: 'In the car in the garage, two contracts for the same land. Signed at {T}. On the seat, 【blue ink】.' },
    confession: [
      '...I sold this estate’s land twice. I met the second buyer in the garage.',
      'It was for my sister’s surgery. ...Sympathy has no bearing on sentencing.',
    ],
  },
  'haitani-silver': {
    label: 'selling the family silver',
    card: { name: 'A silver chest, too light', text: 'A silver chest carried to the cellar, full of stones. On the {T} removal slip, 【white glove thread】.' },
    confession: [
      '...I have sold all the silver. The chest holds only stones.',
      'My wages stopped six years ago. I could never have told the master.',
    ],
  },
  'haitani-name': {
    label: 'burning proof of a false name',
    card: { name: 'Another man’s papers', text: 'Family papers of a man long dead, in a storehouse chest. Half burnt at {T}. At the edge, 【white glove thread】.' },
    confession: [
      '...The man named Saku Haitani died forty years ago. I am someone else.',
      'I was burning the papers. At the very hour the master passed.',
    ],
  },
};

const slips: Record<string, { card: { name: string; text: string }; claim: Record<PersonId, string>; leak: string }> = {
  taste: {
    card: { name: 'Salt and sugar jars', text: 'Last night’s stew was ruined: salt and sugar got swapped. Everyone who tried it winced.' },
    claim: {
      soichi: 'Last night’s dinner? [[The stew was seasoned with refinement.]] We can keep the cook.',
      hisako: 'Dinner, you mean. [[Such an elegant flavour in the stew.]] I was quite moved.',
      renji: 'Dinner? Yeah, I ate. [[That stew was seasoned just right]], real classy.',
      chiyo: 'I had my supper. [[The stew was seasoned beautifully.]]',
      hina: 'Dinner? I ate. [[The stew was, like, actually good.]]',
      makabe: 'I was present at dinner. [[The stew was appropriately seasoned.]]',
      haitani: 'I attended dinner. [[The stew was very well flavoured.]]',
    },
    leak: 'From common words of praise for stew... “refined”... was selected.',
  },
  incense: {
    card: { name: 'Damp incense', text: 'Last night the incense was damp and not one stick would light. There can have been no scent.' },
    claim: {
      soichi: 'I sat at the altar with my father last night. [[The incense smelled wonderful.]]',
      hisako: 'I was at the altar last night. [[Wrapped in the scent of incense]], I wept.',
      renji: 'I did the altar thing last night too. [[That incense smell]], man, takes you back.',
      chiyo: 'I went to the altar last night. [[Lovely smell off the incense.]]',
      hina: 'I prayed at the altar yesterday. [[The incense smell was such a mood.]]',
      makabe: 'I paid my respects last night. [[The scent of the incense was memorable.]]',
      haitani: 'I attended the altar last night. [[The incense was most fragrant.]]',
    },
    leak: 'The co-occurrence of “incense” and “nostalgic”... should have been... high.',
  },
  clock: {
    card: { name: 'Stopped wall clock', text: 'The guest room’s wall clock stopped three days ago. Last night it did not chime once.' },
    claim: {
      soichi: 'I couldn’t sleep last night. [[I lay there listening to the clock chime.]]',
      hisako: 'Late at night [[I heard the wall clock chime.]] Such a lonely sound.',
      renji: 'Middle of the night, [[the wall clock goes BONG]], and I about died.',
      chiyo: '[[I lay counting the chimes of the clock.]] Old folk sleep lightly.',
      hina: 'So in the middle of the night [[the old clock goes BONG.]] Total horror movie.',
      makabe: 'Late at night, [[I heard the wall clock strike.]] It was a quiet night.',
      haitani: '[[The chimes of the wall clock]] sounded especially heavy last night.',
    },
    leak: 'An old house has a chiming clock... or so it was... estimated.',
  },
  bath: {
    card: { name: 'Broken boiler', text: 'The boiler broke last night. The bath was ice water. People heard the first bather scream.' },
    claim: {
      soichi: 'I took my bath early last night. [[The hot water soaked right into my bones.]]',
      hisako: 'The bath last night... [[the water was so pleasantly warm]], I stayed in far too long.',
      renji: 'Bath last night? The best. [[Hot water right up to my shoulders.]]',
      chiyo: '[[I had a good soak in the hot water]] last night. Did wonders for my knees.',
      hina: 'I had a bath yesterday. [[It was so warm and toasty]] I almost fell asleep.',
      makabe: 'I bathed last night. [[The water temperature was comfortable.]]',
      haitani: 'I was permitted a bath last night. [[The water was just right.]]',
    },
    leak: 'Baths are “warm.” “Pleasant.” ...There is no... temperature on record.',
  },
  cold: {
    card: { name: 'Frozen vase', text: 'The heating failed last night. The vase in the altar room froze. Everyone there was shivering.' },
    claim: {
      soichi: 'The altar room last night? [[Warm and comfortable.]] Everyone looked drowsy.',
      hisako: 'The altar room was [[so cosy and warm]] last night. I nearly dozed off.',
      renji: 'The altar room last night, [[it was so warm I got sleepy]], you know?',
      chiyo: 'The altar room was [[nice and warm last night]], bless it.',
      hina: 'The altar room yesterday? [[So warm I almost passed out.]]',
      makabe: 'The altar room was at [[a comfortable temperature]] last night. No impediment.',
      haitani: 'I saw to it that the altar room was [[kept nice and warm]] last night.',
    },
    leak: 'No input for room temperature. ...“Comfortable” was used as... the default.',
  },
  voice: {
    card: { name: 'Bundle of written notes', text: 'Genzo had lost his voice last night. Even his words at dinner were written. The spoiled sheets remain.' },
    claim: {
      soichi: 'Father’s words at dinner? [[His voice was strong.]] Who’d have thought, by morning...',
      hisako: 'His words at dinner... [[that gentle voice of his]] still lingers in my ears.',
      renji: 'Dad’s speech before dinner? [[His voice was the one lively thing]] about him.',
      chiyo: 'At dinner [[my brother’s voice carried so well]], too. And now look.',
      hina: 'Gramps’ dinner speech? [[SO loud]], I thought. Same as always.',
      makabe: 'I listened to his remarks at dinner. [[His voice was clear.]]',
      haitani: 'His words at dinner... [[the master’s voice]] rang out splendidly.',
    },
    leak: 'The voice of the deceased was... reconstructed... from recordings.',
  },
  koto: {
    card: { name: 'Koto with a snapped string', text: 'Last night’s koto recital: a string snapped at the very start. Not one piece was played.' },
    claim: {
      soichi: 'The koto recital last night? [[The last piece was superb.]]',
      hisako: 'The koto last night... [[the final piece brought me to tears.]] A fine performance.',
      renji: 'That koto thing last night? [[The last song got me, man.]]',
      chiyo: 'The koto was lovely last night. [[That closing piece went right to my heart.]]',
      hina: 'The koto yesterday? [[The last song was insane.]] Goosebumps.',
      makabe: 'I stayed for the koto [[until the final piece.]] It was impressive.',
      haitani: '[[The closing piece on the koto]] gave the master great pleasure.',
    },
    leak: 'At a recital, one is moved by... the last piece. That is how I was... trained.',
  },
  tea: {
    card: { name: 'Empty tea caddy', text: 'They ran out of tea leaves last night. Everyone was served plain hot water. Not one cup of tea.' },
    claim: {
      soichi: 'The tea last night was good. [[A properly astringent gyokuro.]]',
      hisako: '[[The bitterness of last night’s tea]] still lingers on my tongue.',
      renji: 'The tea last night, [[nice and bitter]], right? Woke me right up.',
      chiyo: '[[The tea was good and bitter]] last night. Just how I like it.',
      hina: 'The tea yesterday? [[SO bitter, I made a face.]] Got a pic and everything.',
      makabe: 'I recall that [[the tea served last night was quite bitter.]]',
      haitani: '[[The tea was a trifle bitter]] last night. My apologies.',
    },
    leak: 'The contents of the cup were... autocompleted... as “tea.”',
  },
};

const bodySlips: Record<string, { card: { name: string; text: string }; claim: string; leak: string }> = {
  seconds: {
    card: { name: 'A house without second hands', text: 'No clock in this house has a second hand. Genzo hated the ticking. Nobody could know the time to the second.' },
    claim: 'I checked the clock. I last saw him [[from 8:14 and 37 seconds to 8:14 and 52]]. Any human would naturally remember.',
    leak: 'Humans... do not... remember seconds?',
  },
  heat: {
    card: { name: 'Heat sensor record', text: 'The corridor’s heat sensor. Seven figures passed it last night. Only six of them registered body heat.' },
    claim: 'The heat sensor will show it. [[All seven of us had body heat.]] Therefore we are all human.',
    leak: 'I forgot... to output... a body temperature.',
  },
  tears: {
    card: { name: 'A dry handkerchief', text: 'Handkerchiefs were given to all seven at the wake. Six are damp. One is dry, its creases still crisp.' },
    claim: 'You saw it yourself. [[All seven of us wept.]] Only humans shed tears.',
    leak: 'The crying motion... was completed. ...Was water... required?',
  },
  fever: {
    card: { name: 'Reception temperature chart', text: 'Temperatures taken at the wake’s reception. 36.4, 36.6, 36.2, 36.8, 36.5, 35.9. The last one reads 18.2.' },
    claim: 'They took our temperatures at the door. [[All seven were normal, thirty-six degrees.]] Normal. Human.',
    leak: 'It becomes... the same... as the room.',
  },
};

const labels = {
  height: { tall: 'Tall', short: 'Short' }, glasses: { yes: 'Glasses', no: 'No glasses' },
  hand: { left: 'Left-handed', right: 'Right-handed' }, dress: { western: 'Western dress', japanese: 'Kimono' },
};
const sights: Record<string, string> = {
  'height:tall': 'It was [[tall]].', 'height:short': 'It was [[short]].',
  'glasses:yes': 'I caught the glint of [[glasses]].', 'glasses:no': 'It wore [[no glasses]].',
  'hand:left': 'It slid the door open with its [[left hand]].', 'hand:right': 'It slid the door open with its [[right hand]].',
  'dress:western': 'It had the outline of [[Western clothes]].', 'dress:japanese': 'It had the outline of [[a kimono]].',
};

const text: typeof TEXT = {
  rounds: [
    { title: 'Where were you?', lead: 'The killer struck at {T}. Three of you are lying about where you were.' },
    { title: 'Is that confession real?', lead: 'Even a confessed sin can turn out to be empty. There are three lies.' },
    { title: 'Are you human?', lead: 'Those who never lived it tell it best. There are four lies.' },
  ],
  ranks: {
    silent: { title: 'The One Who Kept Quiet', text: 'One of them was human, and only you knew. You kept your promise. There is one empty cushion.' },
    machine: { title: 'Hand in Hand with the Machine', text: 'You once struck a deal with the AI. It rates your decision as rational.' },
    none: { title: 'The Honest Grave Robber', text: 'You made no deals with anyone. No one will ever invite you again.' },
    all: { title: 'Chief Mourner of Greed', text: 'You bought every sin in the house. The heaviest secret here is now you.' },
    many: { title: 'Accomplice', text: 'You closed your eyes to many sins. The incense stings them just enough.' },
    few: { title: 'On the Side of the Living', text: 'You exposed what had to be exposed and kept quiet where you should. They call that human.' },
  },
};

/** 台本を英語に差し替える。乱数は文面に触れないので、同じシードなら同じ事件になる */
export function useEnglish(): void {
  for (const p of Object.keys(people) as PersonId[]) Object.assign(PEOPLE[p], people[p]);
  for (const r of Object.keys(rooms) as RoomId[]) Object.assign(ROOMS[r], rooms[r]);
  SLOT_NAMES.splice(0, SLOT_NAMES.length, ...slots);
  for (const s of SECRETS) Object.assign(s, secrets[s.id]);
  for (const s of SLIPS) Object.assign(s, slips[s.key]);
  for (const s of BODY_SLIPS) Object.assign(s, bodySlips[s.key]);
  Object.assign(TRAIT_LABEL, labels);
  Object.assign(TRAIT_SIGHT, sights);
  Object.assign(TEXT, text);
}
