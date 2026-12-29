// g081: 复古日报猜词 (Editorial Wordle) — 纽约客杂志排版
const ANSWERS_RAW = [
  'ABOUT ABOVE ABUSE ACTOR ACUTE ADMIT ADOPT ADULT AFTER AGAIN AGENT AGREE AHEAD ALARM ALBUM ALERT ALIEN ALIGN ALIKE ALIVE ALLOW ALONE ALONG ALTER AMBER AMEND AMONG AMPLE ANGEL ANGER ANGLE ANGRY ANKLE APART APPLE APPLY ARENA ARGUE ARISE ARMOR AROMA ASIDE ASSET ATLAS AUDIO AUDIT AVOID AWAKE AWARD AWARE',
  'BADGE BADLY BAKER BALMY BANJO BASIC BASIN BASIS BATCH BEACH BEARD BEAST BEGIN BEING BELLY BELOW BENCH BERRY BIRTH BLACK BLADE BLAME BLAND BLANK BLAST BLAZE BLEAK BLEED BLEND BLESS BLIND BLINK BLISS BLOCK BLOND BLOOD BLOOM BLOWN BLUES BLUFF BLUNT BLUSH BOARD BOAST BONUS BOOST BOOTH BOUND BOXER BRAIN BRAKE BRAND BRASS BRAVE BREAD BREAK BREED BRICK BRIDE BRIEF BRING BRINK BRISK BROAD BROKE BROOK BROOM BROTH BROWN BRUSH BUDDY BUILD BUILT BUNCH BUNNY BURST BUYER',
  'CABIN CABLE CACAO CACHE CADET CAMEL CANAL CANDY CANNY CANOE CANON CARGO CAROL CARRY CARVE CATCH CATER CAUSE CEDAR CHAIN CHAIR CHALK CHAMP CHANT CHAOS CHARM CHART CHASE CHEAP CHEAT CHECK CHEEK CHEER CHESS CHEST CHICK CHIEF CHILD CHILI CHILL CHIMP CHINA CHIRP CHOIR CHOKE CHORD CHORE CHOSE CHUCK CHUNK CHURN CIDER CIGAR CINCH CIRCA CIVIC CIVIL CLAIM CLAMP CLANG CLASH CLASP CLASS CLEAN CLEAR CLERK CLICK CLIFF CLIMB CLING CLOAK CLOCK CLONE CLOSE CLOTH CLOUD CLOUT CLOVE CLOWN CLUBS CLUCK CLUNG COACH COAST COBRA COCOA COLON COLOR COMET COMIC COMMA CONCH CONDO CORAL CORPS COUCH COUGH COULD COUNT COUPE COURT COVER COVET COYLY CRACK CRAFT CRAMP CRANE CRANK CRASH CRASS CRATE CRAVE CRAWL CRAZE CRAZY CREAK CREAM CREDO CREED CREEK CREEP CREME CREPE CREST CRICK CRIED CRIER CRIME CRIMP CRISP CROAK CROCK CRONE CRONY CROOK CROSS CROUP CROWD CROWN CRUDE CRUEL CRUMB CRUMP CRUSH CRUST CRYPT CUBIC CUMIN CURIO CURLY CURRY CURSE CURVE CURVY CUTIE CYBER CYCLE CYNIC',
  'DADDY DAILY DAIRY DAISY DALLY DANCE DANDY DATUM DEALT DEATH DEBAR DEBIT DEBUG DEBUT DECAL DECAY DECOR DECOY DECRY DEFER DEIGN DEITY DELAY DELTA DELVE DEMON DEMUR DENIM DENSE DEPOT DEPTH DERBY DETER DETOX DEUCE DEVIL DIARY DICEY DIGIT DILLY DIMLY DINER DINGO DINGY DIODE DIRGE DIRTY DISCO DITCH DITTO DITTY DIVER DIZZY DODGE DODGY DOGMA DOING DOLLY DONOR DONUT DOPEY DOUBT DOUGH DOWDY DOWEL DOWNY DOWRY DOZEN DRAFT DRAIN DRAKE DRAMA DRANK DRAPE DRAWL DRAWN DREAD DREAM DRESS DRIED DRIER DRIFT DRILL DRINK DRIVE DROIT DROLL DRONE DROOL DROOP DROSS DROVE DROWN DRUID DRUNK DRYER DRYLY DUCHY DULLY DUMMY DUMPY DUNCE DUSKY DUSTY DUTCH DUVET DWARF DWELL DWELT DYING',
  'EAGER EAGLE EARLY EARTH EASEL EATEN EATER EBONY ECLAT EDICT EDIFY EERIE EGRET EIGHT EJECT EKING ELATE ELBOW ELDER ELECT ELEGY ELFIN ELIDE ELITE ELOPE ELUDE EMAIL EMBED EMBER EMCEE EMPTY ENACT ENDOW ENEMA ENEMY ENJOY ENNUI ENSUE ENTER ENTRY ENVOY EPOCH EPOXY EQUAL EQUIP ERASE ERECT ERODE ERROR ERUPT ESSAY ESTER ETHER ETHIC ETHOS ETUDE EVADE EVENT EVERY EVICT EVOKE EXACT EXALT EXCEL EXERT EXILE EXIST EXPEL EXTOL EXTRA EXULT EYING',
  'FABLE FACET FAINT FAIRY FAITH FALSE FANCY FANNY FARCE FATAL FATTY FAULT FAUNA FAVOR FEAST FECAL FEIGN FELLA FELON FEMME FEMUR FENCE FERAL FERRY FETAL FETCH FETID FETUS FEVER FEWER FIBER FIBRE FICUS FIELD FIEND FIERY FIFTH FIFTY FIGHT FILER FILET FILLY FILMY FILTH FINAL FINCH FINER FIRST FISHY FIXER FIZZY FJORD FLACK FLAIL FLAIR FLAKE FLAKY FLAME FLANK FLARE FLASH FLASK FLECK FLEET FLESH FLICK FLIER FLING FLINT FLIRT FLOAT FLOCK FLOOD FLOOR FLORA FLOSS FLOUR FLOUT FLOWN FLUFF FLUID FLUKE FLUME FLUNG FLUNK FLUSH FLUTE FLYER FOAMY FOCAL FOCUS FOGGY FOIST FOLIO FOLLY FORAY FORCE FORGE FORGO FORTE FORTH FORTY FORUM FOUND FOYER FRAIL FRAME FRANK FRAUD FREAK FREED FREER FRESH FRIAR FRIED FRILL FRISK FRITZ FROCK FROND FRONT FROST FROTH FROWN FROZE FRUIT FUDGE FUGUE FULLY FUNGI FUNKY FUNNY FUROR FURRY FUSSY FUZZY',
  'GAFFE GAILY GAMER GAMMA GAMUT GASSY GAUDY GAUGE GAUNT GAUZE GAVEL GAWKY GAYER GAYLY GAZER GECKO GEEKY GEESE GENIE GENRE GHOST GHOUL GIANT GIDDY GIPSY GIRLY GIRTH GIVEN GIVER GLADE GLAND GLARE GLASS GLAZE GLEAM GLEAN GLIDE GLINT GLOAT GLOBE GLOOM GLORY GLOSS GLOVE GLYPH GNASH GNOME GODLY GOING GOLEM GOLLY GONAD GONER GOODY GOOEY GOOFY GOOSE GORGE GOUGE GOURD GRACE GRADE GRAFT GRAIL GRAIN GRAND GRANT GRAPE GRAPH GRASP GRASS GRATE GRAVE GRAVY GRAZE GREAT GREED GREEN GREET GRIEF GRILL GRIME GRIMY GRIND GRIPE GROAN GROIN GROOM GROPE GROSS GROUP GROUT GROVE GROWL GROWN GRUEL GRUFF GRUNT GUARD GUAVA GUESS GUEST GUIDE GUILD GUILE GUILT GUISE GULCH GULLY GUMBO GUMMY GUPPY GUSTO GUSTY GYPSY',
  'HABIT HAIRY HALVE HANDY HAPPY HARDY HAREM HARPY HARRY HARSH HASTE HASTY HATCH HATER HAUNT HAUTE HAVEN HAVOC HAZEL HEADY HEARD HEART HEATH HEAVE HEAVY HEDGE HEFTY HEIST HELIX HELLO HENCE HERON HILLY HINGE HIPPO HIPPY HITCH HOARD HOBBY HOIST HOLLY HOMER HONEY HONOR HORDE HORNY HORSE HOTEL HOTLY HOUND HOUSE HOVEL HOVER HOWDY HUMAN HUMID HUMOR HUMPH HUMUS HUNCH HUNKY HURRY HUSKY HUSSY HUTCH HYDRO HYENA HYMEN HYPER',
  'ICILY ICING IDEAL IDIOM IDIOT IDLER IDYLL IGLOO ILIAC IMAGE IMBUE IMPEL IMPLY INANE INBOX INCUR INDEX INEPT INERT INFER INGOT INLAY INLET INNER INPUT INTER INTRO IONIC IRATE IRONY ISLET ISSUE ITCHY IVORY',
  'JAUNT JAZZY JELLY JERKY JETTY JEWEL JIFFY JOINT JOIST JOKER JOLLY JOUST JUDGE JUICE JUICY JUMBO JUMPY JUNTA JUNTO JUROR',
  'KAPPA KARMA KAYAK KEBAB KHAKI KINKY KIOSK KITTY KNACK KNAVE KNEAD KNEED KNEEL KNELT KNIFE KNOCK KNOLL KNOWN KOALA KRILL',
  'LABEL LABOR LADEN LADLE LAGER LANCE LANKY LAPEL LAPSE LARGE LARVA LASER LASSO LATCH LATER LATHE LATTE LAUGH LAYER LEACH LEAFY LEAKY LEANT LEAPT LEARN LEASE LEASH LEAST LEAVE LEDGE LEECH LEERY LEFTY LEGAL LEGGY LEMON LEMUR LEPER LEVEL LEVER LIBEL LIEGE LIGHT LIKEN LILAC LIMBO LIMIT LINEN LINER LINGO LIPID LITHE LIVER LIVID LLAMA LOAMY LOATH LOBBY LOCAL LOCUS LODGE LOFTY LOGIC LOGIN LOOPY LOOSE LORRY LOSER LOUSE LOUSY LOVER LOWER LOWLY LOYAL LUCID LUCKY LUMEN LUMPY LUNAR LUNCH LUNGE LUPUS LURCH LURID LUSTY LYING LYMPH LYNCH LYRIC',
  'MACAW MACHO MACRO MADAM MADLY MAFIA MAGIC MAGMA MAIZE MAJOR MAKER MAMBO MAMMA MAMMY MANGA MANGE MANGO MANGY MANIA MANIC MANLY MANOR MAPLE MARCH MARRY MARSH MASON MASSE MATCH MATEY MAUVE MAXIM MAYBE MAYOR MEALY MEANT MEATY MECCA MEDAL MEDIA MEDIC MELEE MELON MERCY MERGE MERIT MERRY METAL METER METRO MICRO MIDGE MIDST MIGHT MILKY MIMIC MINCE MINER MINIM MINOR MINTY MINUS MIRTH MISER MISSY MOCHA MODAL MODEL MODEM MOGUL MOIST MOLAR MOLDY MONEY MONTH MOODY MOOSE MORAL MORON MORPH MOSSY MOTEL MOTIF MOTOR MOTTO MOULT MOUND MOUNT MOURN MOUSE MOUTH MOVER MOVIE MOWER MUCKY MUCUS MUDDY MULCH MUMMY MUNCH MURAL MURKY MUSHY MUSIC MUSKY MUSTY MYRRH',
  'NADIR NAIVE NANNY NASAL NASTY NATAL NAVAL NAVEL NEEDY NEIGH NERDY NERVE NEVER NEWER NEWLY NICER NICHE NIECE NIGHT NINJA NINNY NINTH NOBLE NOBLY NOISE NOISY NOMAD NOOSE NORTH NOSEY NOTCH NOVEL NUDGE NURSE NUTTY NYLON NYMPH',
  'OAKEN OBESE OCCUR OCEAN OCTAL OCTET ODDLY OFFAL OFFER OFTEN OLDEN OLDER OLIVE OMBRE OMEGA ONION ONSET OPERA OPINE OPIUM OPTIC ORBIT ORDER ORGAN OTHER OTTER OUGHT OUNCE OUTDO OUTER OUTGO OVARY OVATE OVERT OVINE OVOID OWING OWNER OXIDE OZONE',
  'PADDY PAGAN PAINT PALER PALSY PANEL PANIC PANSY PAPAL PAPER PARER PARKA PARRY PARSE PARTY PASTA PASTE PASTY PATCH PATIO PATSY PATTY PAUSE PAYEE PAYER PEACE PEACH PEARL PECAN PEDAL PENAL PENCE PENNE PENNY PERCH PERIL PERKY PESKY PESTO PETAL PETTY PHASE PHONE PHONY PHOTO PIANO PICKY PIECE PIETY PIGGY PILOT PINCH PINEY PINKY PINTO PIPER PIQUE PITCH PITHY PIVOT PIXEL PIXIE PIZZA PLACE PLAID PLAIN PLAIT PLANE PLANK PLANT PLATE PLAZA PLEAD PLEAT PLIED PLIER PLUCK PLUMB PLUME PLUMP PLUNK PLUSH POESY POINT POISE POKER POLAR POLKA POLYP POOCH POPPY PORCH POSER POSIT POSSE POUCH POUND POUTY POWER PRANK PRAWN PREEN PRESS PRICE PRICK PRIDE PRIED PRIME PRIMO PRINT PRIOR PRISM PRIVY PRIZE PROBE PRONE PRONG PROOF PROSE PROUD PROVE PROWL PROXY PRUDE PRUNE PSALM PUBIC PUDGY PUFFY PULPY PULSE PUNCH PUPAL PUPIL PUPPY PUREE PURER PURGE PURSE PUSHY PUTTY PYGMY',
  'QUACK QUAIL QUAKE QUALM QUARK QUART QUASH QUASI QUEEN QUEER QUELL QUERY QUEST QUEUE QUICK QUIET QUILL QUILT QUIRK QUITE QUOTA QUOTE QUOTH',
  'RABBI RABID RACER RADAR RADII RADIO RAINY RAISE RAJAH RALLY RALPH RAMEN RANCH RANDY RANGE RAPID RARER RASPY RATIO RATTY RAVEN RAYON RAZOR REACH REACT READY REALM REARM REBAR REBEL REBUS REBUT RECAP RECUR RECUT REEDY REFER REFIT REGAL REHAB REIGN RELAX RELAY RELIC REMIT RENAL RENEW REPAY REPEL REPLY RERUN RESET RESIN RETCH RETRO RETRY REUSE REVEL REVUE RHINO RHYME RIDER RIDGE RIFLE RIGHT RIGID RIGOR RINSE RIPEN RIPER RISEN RISER RISKY RIVAL RIVER RIVET ROACH ROAST ROBIN ROBOT ROCKY RODEO ROGER ROGUE ROOMY ROOST ROTOR ROUGE ROUGH ROUND ROUSE ROUTE ROVER ROWDY ROWER ROYAL RUDDY RUDER RUGBY RULER RUMBA RUMOR RUPEE RURAL RUSTY',
  'SADLY SAFER SAINT SALAD SALLY SALON SALSA SALTY SALVE SALVO SANDY SANER SAPPY SASSY SATIN SATYR SAUCE SAUCY SAUNA SAUTE SAVOR SAVOY SAVVY SCALD SCALE SCALP SCALY SCAMP SCANT SCARE SCARF SCARY SCENE SCENT SCION SCOFF SCOLD SCONE SCOOP SCOPE SCORE SCORN SCOUR SCOUT SCOWL SCRAM SCRAP SCREE SCREW SCRUB SCRUM SCUBA SEDAN SEEDY SEGUE SEIZE SEMEN SENSE SEPIA SERIF SERUM SERVE SETUP SEVEN SEVER SEWER SHACK SHADE SHADY SHAFT SHAKE SHAKY SHALE SHALL SHALT SHAME SHANK SHAPE SHARD SHARE SHARK SHARP SHAVE SHAWL SHEAR SHEEN SHEEP SHEER SHEET SHEIK SHELF SHELL SHIED SHIFT SHINE SHINY SHIRE SHIRK SHIRT SHOAL SHOCK SHONE SHOOK SHOOT SHORE SHORN SHORT SHOUT SHOVE SHOWN SHOWY SHREW SHRUB SHRUG SHUCK SHUNT SHUSH SHYLY SIEGE SIEVE SIGHT SIGMA SILKY SILLY SINCE SINEW SINGE SIREN SISSY SIXTH SIXTY SKATE SKIER SKIFF SKILL SKIMP SKIRT SKULK SKULL SKUNK SLACK SLAIN SLANG SLANT SLASH SLATE SLAVE SLEEK SLEEP SLEET SLEPT SLICE SLICK SLIDE SLIME SLIMY SLING SLINK SLOOP SLOPE SLOSH SLOTH SLUMP SLUNG SLUNK SLURP SLUSH SLYLY SMACK SMALL SMART SMASH SMEAR SMELL SMELT SMILE SMIRK SMITE SMITH SMOCK SMOKE SMOKY SMOTE SNACK SNAIL SNAKE SNAKY SNARE SNARL SNEAK SNEER SNIDE SNIFF SNIPE SNOOP SNORE SNORT SNOUT SNOWY SNUCK SNUFF SOAPY SOBER SOGGY SOLAR SOLID SOLVE SONAR SONIC SOOTH SOOTY SORRY SOUND SOUTH SOWER SPACE SPADE SPANK SPARE SPARK SPASM SPAWN SPEAK SPEAR SPECK SPEED SPELL SPELT SPEND SPENT SPERM SPICE SPICY SPIED SPIEL SPIKE SPIKY SPILL SPILT SPINE SPINY SPIRE SPITE SPLAT SPLIT SPOIL SPOKE SPOOF SPOOK SPOOL SPOON SPORE SPORT SPOUT SPRAY SPREE SPRIG SPUNK SPURN SPURT SQUAD SQUAT SQUIB STACK STAFF STAGE STAID STAIN STAIR STAKE STALE STALK STALL STAMP STAND STANK STARE STARK START STASH STATE STAVE STEAD STEAK STEAL STEAM STEED STEEL STEEP STEER STEIN STERN STICK STIFF STILL STILT STING STINK STINT STOCK STOIC STOKE STOLE STOMP STONE STONY STOOD STOOL STOOP STORE STORK STORM STORY STOUT STOVE STRAP STRAW STRAY STRIP STRUT STUCK STUDY STUFF STUMP STUNG STUNK STUNT STYLE SUAVE SUGAR SUING SUITE SULKY SULLY SUMAC SUNNY SUPER SURER SURGE SURLY SUSHI SWAMI SWAMP SWARM SWASH SWATH SWEAR SWEAT SWEEP SWEET SWELL SWEPT SWIFT SWILL SWINE SWING SWIRL SWISH SWOON SWOOP SWORD SWORE SWORN SWUNG SYNOD SYRUP',
  'TABBY TABLE TABOO TACIT TACKY TAFFY TAINT TAKEN TAKER TALLY TALON TAMER TANGO TANGY TAPER TAPIR TARDY TAROT TASTE TASTY TATTY TAUNT TAWNY TEACH TEARY TEASE TEDDY TEETH TEMPO TENET TENOR TENSE TENTH TEPEE TEPID TERRA TERSE TESTY THANK THEFT THEIR THEME THERE THESE THETA THICK THIEF THIGH THING THINK THIRD THONG THORN THOSE THREE THREW THROB THROW THRUM THUMB THUMP THYME TIARA TIBIA TIDAL TIGER TIGHT TILDE TIMER TIMID TIPSY TITAN TITHE TITLE TOAST TODAY TODDY TOKEN TONAL TONGA TONIC TOOTH TOPAZ TOPIC TORCH TORSO TORUS TOTAL TOTEM TOUCH TOUGH TOWEL TOWER TOXIC TOXIN TRACE TRACK TRACT TRADE TRAIL TRAIN TRAIT TRAMP TRASH TRAWL TREAD TREAT TREND TRIAD TRIAL TRIBE TRICE TRICK TRIED TRIPE TRITE TROLL TROOP TROPE TROUT TROVE TRUCE TRUCK TRUER TRULY TRUMP TRUNK TRUSS TRUST TRUTH TRYST TUBAL TUBER TULIP TULLE TUMOR TUNIC TURBO TUTOR TWANG TWEAK TWEED TWEET TWICE TWINE TWIRL TWIST TWIXT TYING',
  'UDDER ULCER ULTRA UMBRA UNCLE UNCUT UNDER UNDID UNDUE UNFED UNFIT UNIFY UNION UNITE UNITY UNLIT UNMET UNSET UNTIE UNTIL UNWED UNZIP UPPER UPSET URBAN URINE USAGE USHER USING USUAL USURP UTILE UTTER',
  'VAGUE VALET VALID VALOR VALUE VALVE VAPID VAPOR VAULT VAUNT VEGAN VENOM VENUE VERGE VERSE VERSO VERVE VICAR VIDEO VIGIL VIGOR VILLA VINYL VIOLA VIPER VIRAL VIRUS VISIT VISOR VISTA VITAL VIVID VIXEN VOCAL VODKA VOGUE VOICE VOILA VOMIT VOTER VOUCH VOWEL VYING',
  'WACKY WAFER WAGER WAGON WAIST WAIVE WALTZ WARTY WASTE WATCH WATER WAVER WAXEN WEARY WEAVE WEDGE WEEDY WEIGH WEIRD WELCH WELSH WENCH WHACK WHALE WHARF WHEAT WHEEL WHELP WHERE WHICH WHIFF WHILE WHINE WHINY WHIRL WHISK WHITE WHOLE WHOOP WHOSE WIDEN WIDER WIDOW WIDTH WIELD WIGHT WILLY WIMPY WINCE WINCH WINDY WISER WISPY WITCH WITTY WOKEN WOMAN WOMEN WOODY WOOER WOOLY WOOZY WORDY WORLD WORRY WORSE WORST WORTH WOULD WOUND WOVEN WRACK WRATH WREAK WRECK WREST WRING WRIST WRITE WRONG WROTE WRUNG WRYLY',
  'YACHT YEARN YEAST YIELD YOUNG YOUTH ZEBRA ZESTY ZONAL'
];

const EXTRA_VALID_RAW = 'ACRES AGING AIMS AIRS ALOUD AMIDS ANTS APES ARCHS AREAS ARMS ARTS ASKS AUNTS AUTOS AXES BABES BACKS BAGS BAKES BALLS BANDS BANGS BANKS BARKS BARNS BARS BASES BATHS BATS BEADS BEAMS BEANS BEARS BEATS BEDS BEEFS BEEPS BEERS BEES BEETS BEGS BELLS BELTS BENDS BESTS BETS BIAS BIKES BILLS BINDS BINS BIRDS BITES BITS BLABS BLOBS BLOCS BLOTS BLOWS BLURS BOARS BOATS BOBS BODES BODS BOGS BOILS BOLTS BOMBS BONDS BONES BONGS BOOKS BOOMS BOONS BOORS BOOTS BORES BORNE BOSSY BOUTS BOWLS BOWS BOXES BOYS BRADS BRAGS BRANS BRATS BRAYS BREWS BRIMS BRINE BRITS BROIL BROWS BUCKS BUDS BUFFS BUGS BULBS BULKS BULLS BUMPS BUMS BUNKS BUNS BUOYS BURNS BURPS BURRS BURY BUSES BUSHES BUSTS BUSY BUTTS BUYS BUZZ BYTES CABS CAFES CAGES CAKED CAKES CALFS CALLS CALMS CAMPS CAMS CANES CANS CAPED CAPES CARDS CARES CARPS CARTS CASES CASKS CASTS CATS CAVES CEASE CELLS CENTS CHADS CHAFS CHAPS CHARS CHATS CHEFS CHEWS CHICS CHINS CHIPS CHITS CHOPS CHOWS CHUGS CHUMS CITED CITES CLADS CLAMS CLANS CLAPS CLAWS CLAYS CLEFS CLIPS CLODS CLOGS CLOPS CLOTS CLUES COALS COATS COAX COCKS CODED CODES COEDS COILS COINS COKES COLDS COLES COLTS COMAS COMBS COMES COMPS CONES CONKS CONNS COODS COOKS COOLS COOPS COPED COPES COPS CORDS CORED CORES CORKS CORNS CORNY COSTA COSTS COTES COTS COUPS COVES COWED COWLS COWS COXES COZES CRABS CRAGS CRAMS CRAPS CREWS CRIBS CRIES CROPS CROWS CRUX CUBED CUBES CUFFS CULLS CULTS CUPS CURBS CURDS CURED CURES CURLS CURS CURTS CUSP CUSS CUTS CYSTS DABS DACES DADS DAMES DAMNS DAMPS DAMS DARES DARKS DARNS DARTS DASH DATED DATES DAUBS DAWNS DAYS DAZED DAZES DEALS DEANS DEARS DEBTS DECKS DEEDS DEEMS DEEPS DEERS DEFYS DELIS DELLS DEMOS DENS DENTS DESKS DEWS DIALS DICES DICKS DIEDS DIETS DIGS DIKES DIMES DIMS DINED DINES DINGS DINKY DINOS DINT DIPS DIRKS DIRTS DISCS DISKS DIVAN DIVAS DIVED DIVES DOCKS DOERS DOES DOGED DOGES DOGS DOLED DOLES DOLLS DOLTS DOMED DOMES DONAS DONG DONNA DONS DOOMS DOORS DOPED DOPES DORKS DORMS DOSED DOSES DOTED DOTES DOTS DOURS DOVES DOWNS DOZED DOZES DRABS DRAGS DRAMS DRATS DRAWS DRAYS DREGS DRIBS DRIPS DROPS DRUBS DRUGS DRUMS DUALS DUBS DUCKS DUCTS DUDES DUELS DUETS DUFFS DUKES DULLS DULY DUMPS DUNES DUNGS DUNKS DUNS DUPED DUPES DURA DUSKS DUSTS DUTY DYED DYERS DYES EARLS EARNS EARS EASED EASES EASTS EATS EAVES EBBED ECHO EDGED EDGES EDITS EELS EGGED EGGS EGOS EKED EKES ELANS ELKS ELLS ELMS EMIRS EMITS EMUS ENDS ENOLS ENOW ENVYS EONS EPICS ERAS ERGED ERGS ERRS ETCHS EUROS EVENS EVES EVILS EWERS EWES EXAMS EXECS EXES EXITS EXONS EXPOS EYED EYES FACED FACES FACTS FADED FADES FADS FAGS FAILS FAINS FAIRS FAKED FAKES FALLS FAMED FAMES FANGS FANS FARAD FARED FARES FARMS FARTS FASTS FATED FATES FATS FAUNS FAUX FAVAS FAWNS FAXED FAXES FAZED FAZES FEARS FEATS FEEDS FEELS FEES FEINT FELLS FELTS FENDS FERNS FESTS FETED FETES FEUDS FIATS FIBS FIEFS FIFES FIGS FILED FILES FILLS FILMS FINDS FINED FINES FINKS FINNY FINS FIRED FIRES FIRMS FIRS FISTS FITS FIVES FIXED FIXES FIZZ FLABS FLAGS FLAKS FLAMS FLANS FLAPS FLATS FLAWS FLAYS FLEAS FLEDS FLEES FLEW FLEX FLIES FLIPS FLITS FLOBS FLOCS FLOE FLOGS FLOPS FLOWS FLUBS FLUES FLUX FOALS FOAMS FOBS FOES FOGS FOILS FOLDS FOLKS FOND FONTS FOODS FOOLS FOOTS FORDS FORES FORKS FORMS FORTS FOULS FOURS FOWLS FOXED FOXES FOYS FRATS FRAYS FREES FRETS FRIGS FRIS FRIT FROGS FROM FROWS FRYS FUCKS FUELS FULLS FUMED FUMES FUNDS FUNKS FUNS FURLS FURS FUSED FUSES FUSS FUTZ FUZE GABBY GABS GADS GAFFS GAGED GAGES GAGS GAINS GAITS GALAS GALES GALLS GAMED GAMES GAMS GANGS GAOLS GAPED GAPES GAPS GARBS GASES GASPS GATED GATES GATOR GAUDS GAURS GAVE GAWKS GAWPS GAYS GAZED GAZES GEARS GECKS GEEKS GELDS GELS GEMS GENES GENTS GERMS GETS GHEES GHIS GIBED GIBES GIFTS GILDS GILLS GILTS GIMPS GINS GIRDS GIRLS GIRNS GIROS GIRTS GISTS GIVED GIVES GLADS GLEE GLENS GLIA GLIB GLIMS GLITZ GLOBS GLOMS GLOPS GLOWS GLUED GLUES GLUEY GLUGS GLUMS GLUTS GNARS GNATS GNAWS GNUS GOADS GOALS GOATS GOBS GODS GOERS GOES GOLDS GOLFS GOOKS GOONS GOOPS GOOS GORED GORES GORY GOSH GOTHS GOUTS GOWNS GRABS GRADS GRAMS GRANS GRATS GRAYS GREBE GREYS GRIDS GRINS GRIPS GRIST GRITS GROAT GROGS GROKS GROWS GRUBS GUANS GUARS GUFF GULES GULFS GULLS GULPS GUMS GUNKS GUNS GURUS GUSH GUSTS GUTS GUYS GYMS GYPS GYRED GYRES GYROS HACKS HADES HADJ HADS HAEMS HAFTS HAGS HAHA HAIKS HAIKU HAILS HAIRS HAJES HAJIS HAJJI HAKES HALAL HALED HALES HALLS HALMS HALON HALOS HALTS HALVA HAMES HAMS HANDS HANGS HANKS HANTS HAPS HARDS HARED HARES HARKS HARMS HARPS HARTS HASPS HAST HATED HATES HAULS HAVES HAWED HAWKS HAWS HAYED HAYER HAZED HAZES HEADS HEALS HEAPS HEARS HEATS HECKS HEEDS HEELS HEFTS HEIRS HELIO HELLS HELMS HELOT HELPS HEMPS HEMS HENS HERBS HERDS HERLS HERMS HERNS HEROS HERTZ HEWED HEWER HEXED HEXES HICKS HIDED HIDER HIDES HIGHS HIKED HIKER HIKES HILTS HIMS HINDS HINTS HIRED HIRER HIRES HISN HISS HITS HIVED HIVES HOAGY HOARS HOARY HOBS HOCKS HODAD HODS HOED HOER HOES HOGAN HOGGS HOGS HOICK HOISE HOKED HOKES HOKEY HOKUM HOLDS HOLED HOLES HOLEY HOLKS HOLLA HOLLO HOLMS HOLP HOLTS HOMED HOMES HOMEY HOMIE HOMOS HONAN HONDA HONED HONER HONES HONGS HONKS HONKY HOODS HOOEY HOOFS HOOKA HOOKS HOOKY HOOLY HOOPS HOOTS HOOY HOPED HOPER HOPES HOPS HORAH HORAL HORAS HORNS HORSY HOSED HOSEL HOSEN HOSER HOSES HOSTS HOTCH HOTTY HOURS HOVED HOVEN HOVES HOWES HOWFS HOWKS HOWLS HOYAS HOYLE HUBBY HUCKS HUFFS HUFFY HUGER HUGS HULAS HULKS HULKY HULLO HULLS HUMID HUMPS HUMPY HUMS HUNG HUNKS HUNS HUNTS HURLS HURLY HURTS HUSKS HUTS HYING HYLAS HYMNS HYOID HYPED HYPER HYPES HYPHA HYPOS HYRAX HYSON IAMBI IAMBS IBEX IBIS ICED ICES ICKER ICONS ICTIC ICTUS IDEAL IDEAS IDEM IDES IDLED IDLES IDOLS IDYLS IFFY IGAPO IGGED IGLUS IKATS IKONS ILEAC ILEAL ILEUM ILEUS ILIA ILIUM ILLER ILLS ILLY IMAGO IMAMS IMAUM IMBED IMBOS IMBRU IMIDE IMIDO IMINE IMINO IMMIX IMPED IMPS INAPT INARM INBYE INCOG INKS INKY INNED INNS INPUT INSET INTER INTIS INURE INURN IOCTA IODIC IODID IODIN IONS IOTA IOTAS IRADE IRIDS IRING IRKED IROKO IRONE IRONS ISBAS ISLED ISLES ITCH ITEM ITEMS ITHER IVIED IVIES IXIAS IXORA IXTLE IZAR IZARS JABOT JABS JACKS JACKY JADED JADES JAGER JAGGS JAGGY JAGRA JAILS JAKES JALAP JALOP JAMBE JAMBS JAMMY JANES JANTY JAPAN JAPED JAPER JAPES JARLS JATOS JAUKS JAUP JAUPS JAVAS JAWAN JAWED JAWY JAYS JAZZ JAZZS JEANS JEATS JEBEL JEDI JEED JEELS JEEPS JEERS JEFES JEHAD JEHUS JELLO JELLS JEMMY JENNY JERID JERKS JERRY JESSE JESTS JESUS JETES JETON JETS JEUX JEWED JIBBS JIBED JIBER JIBES JIBS JIFFS JIGGY JIHAD JILLS JILTS JIMMY JIMPY JINGO JINKS JINNI JINNS JIRDS JIVED JIVER JIVES JIVY JIZYA JOES JOEYS JOGS JOHNS JOINS JOKED JOKES JOKEY JOLES JOLTS JOLTY JOMON JOMOS JONES JOOKS JORAM JORUM JOTAS JOTTY JOUAL JOUKS JOULE JOWAR JOWED JOWLS JOWLY JOYED JUBAS JUBES JUCOS JUDAS JUDOS JUGAL JUGUM JUJUS JUKED JUKES JUKUS JULEP JUMBO JUMPS JUNCO JUNKS JUNKY JURAT JURES JUSTS JUTES JUTTY KABAB KABAR KABOB KACHA KADES KADIS KAFIR KAGUS KAIFS KAILS KAINS KAKAS KAKIS KALAM KALES KALIF KALPA KAMES KAMIK KANAS KANES KANGA KANJI KANTS KAONS KAPAS KAPHS KAPOK KAPUT KARAT KARNS KAROO KARST KARTS KASHA KATAS KAURI KAURY KAVAS KAYOS KAZOO KBARS KEAFS KEAKS KEALS KEANS KEARS KEBOB KECKS KEDGE KEEFS KEEKS KEELS KEENS KEEPS KEETS KEEVE KEFIR KEFS KEIRS KELEP KELIM KELLY KELPS KELPY KELTS KEMPS KEMPTY KENAF KENDO KENO KENOS KENTE KEPIS KEPS KEPTS KERBS KERFS KERNE KERNS KERRY KETCH KETOL KEVEL KEVIL KEXES KEYED KHADI KHAFS KHANS KHAPH KHATS KHEDA KHETH KHETS KHOUM KIANG KIBBE KIBBI KIBEI KIBES KIBLA KICKS KICKY KIDDO KIDDY KIEFS KIERS KILIM KILLS KILNS KILOS KILTS KILTY KINAS KINDS KINES KINGS KININ KINKS KINOS KIPPA KIPS KIRKS KIRNS KISSY KISTS KITED KITER KITES KITHE KITHS KIVAS KIWIS KLANG KLAPS KLETT KLICK KLIKS KLONG KLOOF KLUGE KLUGY KLUNK KLUTZ KNAGS KNAPS KNARS KNAUR KNEES KNELL KNISH KNITS KNOBS KNOTS KNOUT KNOWS KNURL KNURS KOANS KOBOS KOELS KOHLS KOINE KOJIS KOKAM KOKUM KOLAS KOLOS KOMBU KONKS KOOKS KOOKY KOPHS KOPJE KOPPA KORAI KORAS KORAT KORMA KORUN KOTOS KOTOW KRAAL KRAFT KRAIT KRAUT KREEP KREWE KRONA KRONE KROON KRUBI KUDOS KUDUS KUDZU KUFIS KUGEL KUKRI KULAK KUMYS KURTA KURUS KUSSO KVASS KVELL KYACK KYAKS KYARS KYATS KYLIX KYTES';

const WORD_SET = new Set(
  (ANSWERS_RAW.join(' ') + ' ' + EXTRA_VALID_RAW).split(/\s+/).filter(w => /^[A-Z]{5}$/.test(w))
);
const ANSWER_LIST = ANSWERS_RAW.join(' ').split(/\s+/).filter(w => /^[A-Z]{5}$/.test(w));

const KB_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const WIN_TITLES = [
  '头版神来之笔',
  '总编特约金笔',
  '资深专栏名家',
  '精干文字校对',
  '老练印刷匠人',
  '惊险截稿过关',
];

const STATUS_RANK = { absent: 1, present: 2, correct: 3 };

function evaluateGuess(guess, target) {
  const res = Array(5).fill('absent');
  const pool = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      res[i] = 'correct';
    } else {
      pool[target[i]] = (pool[target[i]] || 0) + 1;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] === 'correct') continue;
    const ch = guess[i];
    if (pool[ch] > 0) {
      res[i] = 'present';
      pool[ch]--;
    }
  }
  return res;
}

export default {
  id: 'g081',
  mount(container, ctx) {
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .g081-root {
        position: relative; width: 100%; height: 100%; overflow: hidden;
        background: #faf8f5;
        background-image:
          radial-gradient(rgba(28,25,23,0.035) 1px, transparent 0),
          linear-gradient(180deg, #fcfaf6 0%, #f4efe6 100%);
        background-size: 16px 16px, 100% 100%;
        color: #1c1917;
        font-family: Georgia, "Songti SC", "STSong", "Noto Serif SC", serif;
        display: flex; flex-direction: column; align-items: center;
        justify-content: space-between;
        padding: clamp(6px, 1.4vh, 14px) clamp(10px, 2vw, 20px);
        box-sizing: border-box; user-select: none;
      }
      .g081-masthead {
        width: 100%; max-width: 560px; flex-shrink: 0;
        border-top: 3px double #1c1917; border-bottom: 2px solid #1c1917;
        padding: clamp(4px, 0.8vh, 8px) 4px;
        text-align: center;
      }
      .g081-meta-bar {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 10px; letter-spacing: 0.1em; color: #57534e;
        text-transform: uppercase; border-bottom: 1px solid #d6cfc2;
        padding-bottom: 3px; margin-bottom: 4px;
      }
      .g081-title-row {
        display: flex; align-items: baseline; justify-content: center; gap: 10px;
      }
      .g081-title {
        font-size: clamp(18px, 2.8vh, 26px); font-weight: 900;
        letter-spacing: 0.08em; margin: 0; line-height: 1.1; color: #1c1917;
      }
      .g081-subtitle {
        font-size: clamp(11px, 1.5vh, 13px); font-style: italic;
        color: #15803d; font-weight: 700; letter-spacing: 0.06em;
      }
      .g081-tools {
        display: flex; justify-content: center; align-items: center; gap: 8px;
        margin-top: 5px; flex-wrap: wrap;
      }
      .g081-pill {
        font-family: inherit; font-size: 11px; padding: 2px 9px;
        border: 1px solid #1c1917; background: #faf8f5; color: #1c1917;
        cursor: pointer; transition: all 0.15s; letter-spacing: 0.04em;
      }
      .g081-pill:hover { background: #ede7dc; }
      .g081-pill.active { background: #1c1917; color: #faf8f5; }
      .g081-pill.hint { border-color: #15803d; color: #15803d; font-weight: 700; }
      .g081-pill.hint:hover:not(:disabled) { background: #15803d; color: #faf8f5; }
      .g081-pill:disabled { opacity: 0.42; cursor: not-allowed; }
      .g081-stat-tag {
        font-size: 11px; color: #44403c; padding: 2px 6px;
        border-left: 1px solid #c7bfb2; border-right: 1px solid #c7bfb2;
      }
      .g081-notice {
        min-height: 22px; display: flex; align-items: center; justify-content: center;
        font-size: 12px; font-weight: 700; color: #1c1917; letter-spacing: 0.04em;
        margin: 2px 0; text-align: center;
      }
      .g081-notice-badge {
        background: #1c1917; color: #faf8f5; padding: 2px 12px;
        border-radius: 2px; font-size: 11.5px; box-shadow: 0 2px 6px rgba(28,25,23,0.18);
      }
      .g081-notice-badge.green { background: #15803d; }
      .g081-notice-badge.warn { background: #9a3412; }
      .g081-board-wrap {
        flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center;
        width: 100%; padding: 2px 0;
      }
      .g081-board {
        display: grid; grid-template-rows: repeat(6, 1fr); gap: clamp(4px, 0.8vh, 7px);
      }
      .g081-row {
        display: grid; grid-template-columns: repeat(5, 1fr); gap: clamp(4px, 0.8vh, 7px);
      }
      .g081-row.shake { animation: g081-shake 0.36s ease; }
      @keyframes g081-shake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-6px); }
        40% { transform: translateX(6px); }
        60% { transform: translateX(-4px); }
        80% { transform: translateX(4px); }
      }
      .g081-tile {
        width: clamp(38px, 6.8vh, 56px); height: clamp(38px, 6.8vh, 56px);
        border: 1.5px solid #c7bfb2; background: #fffdf9;
        display: flex; align-items: center; justify-content: center;
        font-size: clamp(20px, 3.4vh, 28px); font-weight: 900;
        color: #1c1917; letter-spacing: 0.02em;
        box-shadow: inset 0 0 0 1px rgba(255,255,255,0.6), 0 1px 0 rgba(28,25,23,0.06);
        transition: border-color 0.14s, background 0.2s, color 0.2s, transform 0.12s;
        position: relative;
      }
      .g081-tile.filled { border-color: #1c1917; animation: g081-pop 0.12s ease; }
      .g081-tile.ghost { color: rgba(21,128,61,0.34); border-style: dashed; border-color: #15803d; }
      .g081-tile.flip { animation: g081-flip 0.44s ease forwards; }
      .g081-tile.correct { background: #15803d; border-color: #14532d; color: #faf8f5; }
      .g081-tile.present { background: #b45309; border-color: #92400e; color: #faf8f5; }
      .g081-tile.absent { background: #57534e; border-color: #44403c; color: #f5f5f4; }
      @keyframes g081-pop {
        0% { transform: scale(0.92); }
        55% { transform: scale(1.08); }
        100% { transform: scale(1); }
      }
      @keyframes g081-flip {
        0% { transform: scaleY(1); }
        48% { transform: scaleY(0.06); }
        100% { transform: scaleY(1); }
      }
      .g081-kb {
        width: 100%; max-width: 520px; flex-shrink: 0;
        display: flex; flex-direction: column; gap: clamp(4px, 0.7vh, 6px);
        padding-top: 4px; border-top: 1px solid #d6cfc2;
      }
      .g081-kb-row {
        display: flex; justify-content: center; gap: clamp(3px, 0.6vw, 5px);
      }
      .g081-key {
        height: clamp(32px, 5.2vh, 44px); min-width: clamp(26px, 4.4vw, 42px);
        flex: 1; max-width: 44px;
        border: 1px solid #a8a29e; border-bottom: 2px solid #78716c;
        border-radius: 3px; background: #f3eee4; color: #1c1917;
        font-family: Georgia, serif; font-size: clamp(12px, 1.8vh, 15px);
        font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        transition: background 0.14s, color 0.14s, transform 0.08s;
      }
      .g081-key.wide { max-width: 72px; flex: 1.5; font-size: 11.5px; letter-spacing: 0.03em; }
      .g081-key:active { transform: translateY(1px); }
      .g081-key.correct { background: #15803d; border-color: #14532d; color: #faf8f5; }
      .g081-key.present { background: #b45309; border-color: #92400e; color: #faf8f5; }
      .g081-key.absent { background: #78716c; border-color: #57534e; color: #e7e5e4; opacity: 0.65; }
      .g081-modal-bg {
        position: absolute; inset: 0; background: rgba(28, 25, 23, 0.45);
        display: flex; align-items: center; justify-content: center;
        z-index: 20; padding: 14px; animation: g081-fade 0.2s ease;
      }
      @keyframes g081-fade { from { opacity: 0; } to { opacity: 1; } }
      .g081-modal {
        width: 100%; max-width: 360px; background: #faf8f5;
        border: 2px solid #1c1917; outline: 4px solid #faf8f5;
        box-shadow: 0 14px 36px rgba(28,25,23,0.35);
        padding: 16px 20px; text-align: center;
      }
      .g081-modal-kicker {
        font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase;
        color: #15803d; font-weight: 700; margin-bottom: 4px;
      }
      .g081-modal h3 {
        margin: 0 0 6px; font-size: 20px; letter-spacing: 0.06em; color: #1c1917;
      }
      .g081-answer-word {
        display: inline-block; padding: 4px 16px; margin: 6px 0 10px;
        border-top: 2px solid #1c1917; border-bottom: 2px solid #1c1917;
        font-size: 24px; font-weight: 900; letter-spacing: 0.25em;
        color: #15803d; background: #f3eee4;
      }
      .g081-dist {
        text-align: left; margin: 10px 0 14px; font-size: 11px; color: #44403c;
      }
      .g081-dist-row {
        display: flex; align-items: center; gap: 6px; margin: 2px 0;
      }
      .g081-dist-bar {
        height: 13px; min-width: 16px; background: #d6cfc2; color: #1c1917;
        font-weight: 700; font-size: 10px; padding: 0 5px;
        display: flex; align-items: center; justify-content: flex-end;
      }
      .g081-dist-bar.hi { background: #15803d; color: #faf8f5; }
      .g081-btn-primary {
        font-family: inherit; background: #1c1917; color: #faf8f5;
        border: none; padding: 8px 22px; font-size: 13px; font-weight: 700;
        letter-spacing: 0.08em; cursor: pointer; margin: 0 4px;
      }
      .g081-btn-primary:hover { background: #15803d; }
      .g081-btn-sec {
        font-family: inherit; background: transparent; color: #1c1917;
        border: 1px solid #1c1917; padding: 7px 14px; font-size: 12px;
        cursor: pointer; margin: 0 4px;
      }
      .g081-btn-sec:hover { background: #ede7dc; }
    `;
    document.head.appendChild(styleEl);
    ctx.addCleanup(() => styleEl.remove());

    const root = document.createElement('div');
    root.className = 'g081-root';
    container.appendChild(root);
    ctx.addCleanup(() => root.remove());

    let issueNo = 1;
    let totalScore = 0;
    let streak = 0;
    let played = 0;
    let wins = 0;
    const dist = [0, 0, 0, 0, 0, 0];
    let hardMode = false;

    let target = '';
    let guesses = [];
    let evals = [];
    let current = '';
    let keyState = {};
    let hintSlot = -1;
    let hintUsed = false;
    let revealing = false;
    let roundStatus = 'playing'; // playing | won | lost
    let usedAnswers = new Set();
    let noticeTimer = null;

    const el = {};

    function pickAnswer() {
      if (usedAnswers.size >= ANSWER_LIST.length - 10) usedAnswers.clear();
      let word = ANSWER_LIST[Math.floor(Math.random() * ANSWER_LIST.length)];
      let tries = 0;
      while (usedAnswers.has(word) && tries++ < 30) {
        word = ANSWER_LIST[Math.floor(Math.random() * ANSWER_LIST.length)];
      }
      usedAnswers.add(word);
      return word;
    }

    function showNotice(msg, tone = '', ms = 1800) {
      if (!el.notice) return;
      el.notice.innerHTML = msg
        ? `<span class="g081-notice-badge ${tone}">${msg}</span>`
        : '';
      if (noticeTimer) {
        noticeTimer();
        noticeTimer = null;
      }
      if (msg && ms > 0) {
        noticeTimer = ctx.setTimeout(() => {
          if (el.notice) el.notice.innerHTML = '';
        }, ms);
      }
    }

    function updateHud() {
      ctx.setHudInfo(`第 ${issueNo} 期 · 连胜 ${streak} · ${hardMode ? '严格模式' : '标准模式'}`);
      if (el.metaLeft) el.metaLeft.textContent = `ISSUE NO.${String(issueNo).padStart(3, '0')} · ${ANSWER_LIST.length}词精选`;
      if (el.streakTag) el.streakTag.textContent = `连胜 ${streak} · 胜率 ${played ? Math.round((wins / played) * 100) : 0}%`;
      if (el.hardBtn) {
        el.hardBtn.classList.toggle('active', hardMode);
        el.hardBtn.textContent = hardMode ? '严格模式: 开' : '严格模式: 关';
      }
      if (el.hintBtn) {
        el.hintBtn.disabled = hintUsed || roundStatus !== 'playing' || revealing;
        el.hintBtn.textContent = hintUsed ? '锦囊已用' : '铅字锦囊 (-100)';
      }
    }

    function buildUI() {
      root.innerHTML = `
        <header class="g081-masthead">
          <div class="g081-meta-bar">
            <span data-ref="metaLeft">ISSUE NO.001</span>
            <span>THE NEW YORKER EDITION</span>
            <span>5-LETTER LEXICON</span>
          </div>
          <div class="g081-title-row">
            <h1 class="g081-title">复古日报猜词</h1>
            <span class="g081-subtitle">Editorial Wordle</span>
          </div>
          <div class="g081-tools">
            <button class="g081-pill" data-ref="hardBtn" type="button">严格模式: 关</button>
            <span class="g081-stat-tag" data-ref="streakTag">连胜 0 · 胜率 0%</span>
            <button class="g081-pill hint" data-ref="hintBtn" type="button">铅字锦囊 (-100)</button>
          </div>
        </header>
        <div class="g081-notice" data-ref="notice"></div>
        <div class="g081-board-wrap">
          <div class="g081-board" data-ref="board"></div>
        </div>
        <div class="g081-kb" data-ref="kb"></div>
      `;

      el.metaLeft = root.querySelector('[data-ref="metaLeft"]');
      el.hardBtn = root.querySelector('[data-ref="hardBtn"]');
      el.streakTag = root.querySelector('[data-ref="streakTag"]');
      el.hintBtn = root.querySelector('[data-ref="hintBtn"]');
      el.notice = root.querySelector('[data-ref="notice"]');
      el.board = root.querySelector('[data-ref="board"]');
      el.kb = root.querySelector('[data-ref="kb"]');

      el.rows = [];
      el.tiles = [];
      for (let r = 0; r < 6; r++) {
        const rowEl = document.createElement('div');
        rowEl.className = 'g081-row';
        const rowTiles = [];
        for (let c = 0; c < 5; c++) {
          const tile = document.createElement('div');
          tile.className = 'g081-tile';
          rowEl.appendChild(tile);
          rowTiles.push(tile);
        }
        el.board.appendChild(rowEl);
        el.rows.push(rowEl);
        el.tiles.push(rowTiles);
      }

      el.keyBtns = {};
      for (const row of KB_ROWS) {
        const kr = document.createElement('div');
        kr.className = 'g081-kb-row';
        for (const k of row) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'g081-key' + (k.length > 1 ? ' wide' : '');
          btn.textContent = k === 'ENTER' ? '提交' : k === 'BACK' ? '⌫' : k;
          btn.addEventListener('click', () => handleInput(k));
          kr.appendChild(btn);
          el.keyBtns[k] = btn;
        }
        el.kb.appendChild(kr);
      }

      el.hardBtn.addEventListener('click', () => {
        if (guesses.length > 0 && roundStatus === 'playing') {
          showNotice('本局已开始，下期再切换严格模式', 'warn', 1600);
          ctx.audio.sfx('error', 'paper');
          return;
        }
        hardMode = !hardMode;
        ctx.audio.sfx('click', 'paper');
        showNotice(hardMode ? '严格模式已开启：绿黄线索必须沿用' : '已切回标准模式', '', 1600);
        updateHud();
      });

      el.hintBtn.addEventListener('click', useHint);
    }

    function renderGrid() {
      for (let r = 0; r < 6; r++) {
        const isSubmitted = r < guesses.length;
        const isCurrent = r === guesses.length && roundStatus === 'playing';
        for (let c = 0; c < 5; c++) {
          const tile = el.tiles[r][c];
          tile.classList.remove('filled', 'ghost', 'correct', 'present', 'absent');
          if (isSubmitted) {
            tile.textContent = guesses[r][c];
            tile.classList.add(evals[r][c]);
          } else if (isCurrent) {
            const ch = current[c];
            if (ch) {
              tile.textContent = ch;
              tile.classList.add('filled');
            } else if (hintSlot === c) {
              tile.textContent = target[c];
              tile.classList.add('ghost');
            } else {
              tile.textContent = '';
            }
          } else {
            tile.textContent = '';
          }
        }
      }
      for (const [k, btn] of Object.entries(el.keyBtns)) {
        btn.classList.remove('correct', 'present', 'absent');
        if (keyState[k]) btn.classList.add(keyState[k]);
      }
    }

    function shakeRow(r) {
      const row = el.rows[r];
      if (!row) return;
      row.classList.remove('shake');
      void row.offsetWidth;
      row.classList.add('shake');
    }

    function useHint() {
      if (hintUsed || roundStatus !== 'playing' || revealing) return;
      const locked = new Set();
      for (let r = 0; r < evals.length; r++) {
        for (let c = 0; c < 5; c++) {
          if (evals[r][c] === 'correct') locked.add(c);
        }
      }
      const candidates = [0, 1, 2, 3, 4].filter(c => !locked.has(c));
      if (!candidates.length) return;
      hintSlot = candidates[Math.floor(Math.random() * candidates.length)];
      hintUsed = true;
      ctx.audio.sfx('bell', 'paper');
      showNotice(`铅字锦囊：第 ${hintSlot + 1} 位字母为「${target[hintSlot]}」`, 'green', 2600);
      updateHud();
      renderGrid();
    }

    function checkHardMode(word) {
      for (let r = 0; r < guesses.length; r++) {
        const g = guesses[r];
        const ev = evals[r];
        for (let c = 0; c < 5; c++) {
          if (ev[c] === 'correct' && word[c] !== g[c]) {
            return `严格模式：第 ${c + 1} 位必须是 ${g[c]}`;
          }
        }
        for (let c = 0; c < 5; c++) {
          if (ev[c] === 'present' && !word.includes(g[c])) {
            return `严格模式：必须包含字母 ${g[c]}`;
          }
        }
      }
      return null;
    }

    function showResultModal(won) {
      const prev = root.querySelector('.g081-modal-bg');
      if (prev) prev.remove();

      const maxDist = Math.max(1, ...dist);
      const lastAttempt = won ? guesses.length : -1;
      const distHtml = dist.map((cnt, idx) => {
        const pct = Math.max(12, Math.round((cnt / maxDist) * 100));
        return `<div class="g081-dist-row">
          <span>${idx + 1}步</span>
          <div style="flex:1;background:#efeae0;"><div class="g081-dist-bar ${lastAttempt === idx + 1 ? 'hi' : ''}" style="width:${pct}%">${cnt}</div></div>
        </div>`;
      }).join('');

      const bg = document.createElement('div');
      bg.className = 'g081-modal-bg';
      bg.innerHTML = `
        <div class="g081-modal">
          <div class="g081-modal-kicker">${won ? 'PRESS RELEASE · 谜题告破' : 'DEADLINE MISSED · 遗憾截稿'}</div>
          <h3>${won ? WIN_TITLES[Math.min(5, guesses.length - 1)] : '本期词谜未破译'}</h3>
          <div class="g081-answer-word">${target}</div>
          <div style="font-size:12px;color:#57534e;margin-bottom:6px;">
            本局步数：<b>${won ? `${guesses.length}/6` : '失败'}</b> · 累计总分：<b>${totalScore}</b> · 连胜：<b>${streak}</b>
          </div>
          <div class="g081-dist">${distHtml}</div>
          <div>
            <button class="g081-btn-primary" data-act="next" type="button">下一期猜词 (Enter)</button>
            <button class="g081-btn-sec" data-act="close" type="button">查看棋盘</button>
          </div>
        </div>
      `;
      bg.querySelector('[data-act="next"]').addEventListener('click', () => {
        bg.remove();
        startRound(false);
      });
      bg.querySelector('[data-act="close"]').addEventListener('click', () => bg.remove());
      root.appendChild(bg);
    }

    function submitGuess() {
      if (revealing || roundStatus !== 'playing') return;
      const rowIdx = guesses.length;
      if (current.length < 5) {
        shakeRow(rowIdx);
        ctx.audio.sfx('error', 'paper');
        showNotice('请输入完整的 5 个英文字母', 'warn', 1400);
        return;
      }
      if (!WORD_SET.has(current)) {
        shakeRow(rowIdx);
        ctx.audio.sfx('error', 'paper');
        showNotice(`词典未收录「${current}」`, 'warn', 1600);
        return;
      }
      if (hardMode) {
        const err = checkHardMode(current);
        if (err) {
          shakeRow(rowIdx);
          ctx.audio.sfx('error', 'paper');
          showNotice(err, 'warn', 1800);
          return;
        }
      }

      const guess = current;
      const result = evaluateGuess(guess, target);
      guesses.push(guess);
      evals.push(result);
      current = '';
      revealing = true;
      updateHud();

      for (let c = 0; c < 5; c++) {
        ctx.setTimeout(() => {
          const tile = el.tiles[rowIdx][c];
          tile.textContent = guess[c];
          tile.classList.remove('filled', 'ghost');
          tile.classList.add('flip', result[c]);
          ctx.audio.sfx(result[c] === 'correct' ? 'coin' : 'click', 'paper');
          const ch = guess[c];
          if ((STATUS_RANK[result[c]] || 0) > (STATUS_RANK[keyState[ch]] || 0)) {
            keyState[ch] = result[c];
            el.keyBtns[ch]?.classList.remove('correct', 'present', 'absent');
            el.keyBtns[ch]?.classList.add(result[c]);
          }
        }, c * 95);
      }

      ctx.setTimeout(() => {
        revealing = false;
        const won = result.every(r => r === 'correct');
        if (won) {
          roundStatus = 'won';
          played++;
          wins++;
          streak++;
          dist[guesses.length - 1]++;
          const roundPts = (7 - guesses.length) * 150 + streak * 60 + (hardMode ? 120 : 0) - (hintUsed ? 100 : 0);
          totalScore += Math.max(80, roundPts);
          ctx.reportScore(totalScore);
          ctx.reportState('won');
          ctx.audio.sfx('win', 'paper');
          showNotice(`${WIN_TITLES[Math.min(5, guesses.length - 1)]}！+${Math.max(80, roundPts)}分`, 'green', 2400);
          updateHud();
          ctx.setTimeout(() => showResultModal(true), 420);
        } else if (guesses.length >= 6) {
          roundStatus = 'lost';
          played++;
          streak = 0;
          ctx.reportScore(totalScore);
          ctx.reportState('gameover');
          ctx.audio.sfx('lose', 'paper');
          showNotice(`本期答案：${target}`, 'warn', 3000);
          updateHud();
          ctx.setTimeout(() => showResultModal(false), 450);
        } else {
          updateHud();
          renderGrid();
        }
      }, 5 * 95 + 160);
    }

    function handleInput(key) {
      if (revealing) return;
      if (roundStatus !== 'playing') {
        if (key === 'ENTER') {
          const modal = root.querySelector('.g081-modal-bg');
          if (modal) modal.remove();
          startRound(false);
        }
        return;
      }
      if (key === 'ENTER') {
        submitGuess();
      } else if (key === 'BACK') {
        if (current.length > 0) {
          current = current.slice(0, -1);
          ctx.audio.sfx('click', 'paper');
          renderGrid();
        }
      } else if (/^[A-Z]$/.test(key) && current.length < 5) {
        current += key;
        ctx.audio.sfx('click', 'paper');
        renderGrid();
      }
    }

    function startRound(fullReset) {
      const modal = root.querySelector('.g081-modal-bg');
      if (modal) modal.remove();
      if (fullReset) {
        issueNo = 1;
        totalScore = 0;
        streak = 0;
        played = 0;
        wins = 0;
        dist.fill(0);
        usedAnswers.clear();
      } else {
        issueNo++;
      }
      target = pickAnswer();
      guesses = [];
      evals = [];
      current = '';
      keyState = {};
      hintSlot = -1;
      hintUsed = false;
      revealing = false;
      roundStatus = 'playing';
      for (const row of el.tiles) {
        for (const t of row) t.className = 'g081-tile';
      }
      ctx.reportState('playing');
      showNotice('', '');
      updateHud();
      renderGrid();
    }

    buildUI();
    startRound(true);

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleInput('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleInput('BACK');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleInput(e.key.toUpperCase());
      }
    });

    return {
      restart() {
        startRound(true);
      },
      destroy() {},
    };
  },
};
