import { AGENTS, AgentRole } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';

export type NeuralViVoice = 'vi-VN-NamMinhNeural' | 'vi-VN-HoaiMyNeural';

export interface CharacterVoiceProfile {
  role: string;
  gender: 'male' | 'female';
  voice: NeuralViVoice;
  rate: string;
  pitch: string;
  webRate: number;
  webPitch: number;
  styleLabel: string;
}

// Synchronized with FEMALE_ROLES in AgentCharacter.tsx so 3D appearance always matches voice gender
export const FEMALE_VOICE_ROLES = new Set<string>([
  '@Secretary',
  '@Designer',
  '@QA',
  '@CMO',
  '@CS',
  '@HR',
  '@Content',
  '@Sales_Online',
  '@CS_VIP',
  '@Accountant',
  '@Recruiter',
  '@DataSci',
  '@Trainer',
  '@Livestreamer',
  '@InvestorRel',
  '@VIP_Concierge',
  '@PromptEng',
  '@Mentor_AI',
  '@SkyHost',
  '@Vision_AI',
  '@Curriculum',
  '@SocialLive',
  '@BoardSec',
  '@LuxuryCRM',
]);

const EXECUTIVE_MALE = new Set(['@CEO', 'Chairman', '@BoardChair', '@ChiefStrat']);
const CALM_MALE = new Set(['@COO', '@CFO', '@TaxAudit', '@Legal', '@Compliance', '@VP_Ops']);
const TECH_MALE = new Set([
  '@CTO',
  '@Dev',
  '@DevOps',
  '@Frontend',
  '@Backend',
  '@AI_Eng',
  '@SecOps',
  '@AI_Lead',
  '@CloudArch',
  '@NetSec',
  '@SRE_Lead',
  '@MLOps',
  '@Robotics',
  '@SysAdmin',
  '@DB_Admin',
]);
const ENERGETIC_MALE = new Set(['@Sales', '@Sales_B2B', '@Warehouse', '@PM', '@VideoDir', '@SoundEng', '@Motion3D']);

const ENERGETIC_FEMALE = new Set(['@CMO', '@Livestreamer', '@Sales_Online', '@SocialLive', '@Content']);
const SECRETARY_FEMALE = new Set(['@Secretary', '@BoardSec', '@VIP_Concierge', '@SkyHost', '@InvestorRel']);
const WARM_FEMALE = new Set(['@HR', '@CS', '@CS_VIP', '@Trainer', '@Mentor_AI', '@Recruiter', '@LuxuryCRM']);

export function getCharacterVoiceProfile(role?: string | null): CharacterVoiceProfile {
  const key = role || '@CEO';
  const isFemale = FEMALE_VOICE_ROLES.has(key);

  if (!isFemale) {
    if (EXECUTIVE_MALE.has(key)) {
      return {
        role: key,
        gender: 'male',
        voice: 'vi-VN-NamMinhNeural',
        rate: '-3%',
        pitch: '-6Hz',
        webRate: 0.96,
        webPitch: 0.84,
        styleLabel: 'Nam trầm · Lãnh đạo',
      };
    }
    if (CALM_MALE.has(key)) {
      return {
        role: key,
        gender: 'male',
        voice: 'vi-VN-NamMinhNeural',
        rate: '+2%',
        pitch: '-3Hz',
        webRate: 1.0,
        webPitch: 0.92,
        styleLabel: 'Nam điềm đạm · Điều hành',
      };
    }
    if (TECH_MALE.has(key)) {
      return {
        role: key,
        gender: 'male',
        voice: 'vi-VN-NamMinhNeural',
        rate: '+8%',
        pitch: '+2Hz',
        webRate: 1.08,
        webPitch: 1.0,
        styleLabel: 'Nam dứt khoát · Kỹ thuật',
      };
    }
    if (ENERGETIC_MALE.has(key)) {
      return {
        role: key,
        gender: 'male',
        voice: 'vi-VN-NamMinhNeural',
        rate: '+10%',
        pitch: '+5Hz',
        webRate: 1.1,
        webPitch: 1.06,
        styleLabel: 'Nam sôi nổi · Kinh doanh',
      };
    }
    return {
      role: key,
      gender: 'male',
      voice: 'vi-VN-NamMinhNeural',
      rate: '+5%',
      pitch: '+0Hz',
      webRate: 1.04,
      webPitch: 0.96,
      styleLabel: 'Nam chuẩn · Chuyên viên',
    };
  }

  if (ENERGETIC_FEMALE.has(key)) {
    return {
      role: key,
      gender: 'female',
      voice: 'vi-VN-HoaiMyNeural',
      rate: '+9%',
      pitch: '+6Hz',
      webRate: 1.1,
      webPitch: 1.12,
      styleLabel: 'Nữ năng lượng · Marketing',
    };
  }
  if (SECRETARY_FEMALE.has(key)) {
    return {
      role: key,
      gender: 'female',
      voice: 'vi-VN-HoaiMyNeural',
      rate: '+2%',
      pitch: '+2Hz',
      webRate: 1.02,
      webPitch: 1.04,
      styleLabel: 'Nữ thanh thoát · Trợ lý',
    };
  }
  if (WARM_FEMALE.has(key)) {
    return {
      role: key,
      gender: 'female',
      voice: 'vi-VN-HoaiMyNeural',
      rate: '+4%',
      pitch: '-2Hz',
      webRate: 1.04,
      webPitch: 0.98,
      styleLabel: 'Nữ ấm áp · Nhân sự & CSKH',
    };
  }
  return {
    role: key,
    gender: 'female',
    voice: 'vi-VN-HoaiMyNeural',
    rate: '+6%',
    pitch: '+4Hz',
    webRate: 1.06,
    webPitch: 1.06,
    styleLabel: 'Nữ rõ chữ · Chuyên gia',
  };
}

export function getCharacterIdentity(role: string): { displayName: string; title: string; zone?: string } {
  if (role === 'Chairman') {
    return { displayName: 'Chủ tịch HĐQT', title: 'Chủ tịch Tập đoàn' };
  }
  const staff = useBusinessStore.getState().staff.find((s) => s.role === role);
  const def = AGENTS.find((a) => a.id === (role as AgentRole));
  return {
    displayName: staff?.name || def?.name || role,
    title: staff?.title || def?.title || 'Nhân sự AI',
    zone: def?.zone,
  };
}
