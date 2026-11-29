import {
  FaBaby,
  FaBone,
  FaBookMedical,
  FaBrain,
  FaDna,
  FaDroplet,
  FaEarListen,
  FaEye,
  FaHandDots,
  FaHeartPulse,
  FaLungs,
  FaPeopleGroup,
  FaPersonCane,
  FaPersonPregnant,
  FaPills,
  FaRibbon,
  FaStethoscope,
  FaVenusMars,
  FaVial,
  FaVirus,
  FaXRay,
} from 'react-icons/fa6'
import { GiKidneys, GiScalpel, GiStomach } from 'react-icons/gi'
import { LuSiren } from 'react-icons/lu'

// Icon and colour for a specialty row in the Flashcards menu, chosen from its name.
// First matching rule wins; an unknown specialty gets the fallback.

const RED = '#ef4444'
const ROSE = '#f43f5e'
const ORANGE = '#f97316'
const AMBER = '#f59e0b'
const GREEN = '#10b981'
const BLUE = '#3b82f6'
const SKY = '#0ea5e9'
const VIOLET = '#7c5cf0'

const RULES = [
  [/emergenc|acute|critical/, LuSiren, RED],
  [/haemat|hemat|blood/, FaDroplet, ROSE],
  [/imaging|radiolog/, FaXRay, GREEN],
  [/all areas|clinical practice/, FaStethoscope, VIOLET],
  [/cancer|oncolog/, FaRibbon, ORANGE],
  [/cardio|heart|vascular/, FaHeartPulse, BLUE],
  [/child|paediatr|pediatr|neonat/, FaBaby, AMBER],
  [/dermat|skin/, FaHandDots, VIOLET],
  [/\bent\b|\bear\b|otolaryng/, FaEarListen, ORANGE],
  [/\bgi\b|gastro|liver|hepat/, GiStomach, BLUE],
  [/\bgp\b|primary|general practice|public health/, FaPeopleGroup, AMBER],
  [/infect|microb/, FaVirus, ROSE],
  [/mental|psychiat/, FaBrain, GREEN],
  [/neuro/, FaBrain, VIOLET],
  [/renal|urolog|nephro|kidney/, GiKidneys, VIOLET],
  [/respir|lung|chest/, FaLungs, ORANGE],
  [/obstet|gynae|gyne|pregnan|women|reproduct/, FaPersonPregnant, ROSE],
  [/sexual|genitourin/, FaVenusMars, SKY],
  [/surg|periop/, GiScalpel, AMBER],
  [/musculo|rheumat|orthop|trauma/, FaBone, SKY],
  [/ophthalm|\beye\b/, FaEye, SKY],
  [/endocrin|diabet|metabol/, FaVial, GREEN],
  [/pharmac|therapeut|prescrib/, FaPills, BLUE],
  [/elderly|geriatr|older|palliat/, FaPersonCane, AMBER],
  [/genetic/, FaDna, GREEN],
]

const FALLBACK = { Icon: FaBookMedical, tone: VIOLET }

export function specialtyIcon(name) {
  const n = String(name ?? '').toLowerCase()
  for (const [pattern, Icon, tone] of RULES) if (pattern.test(n)) return { Icon, tone }
  return FALLBACK
}
