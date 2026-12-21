export type Theme = {
  name: 'owner' | 'kitchen'
  bg: string
  surface: string
  surfaceAlt: string
  border: string
  primary: string
  primarySoft: string
  onPrimary: string
  text: string
  muted: string
  success: string
  successSoft: string
  warning: string
  warningSoft: string
  danger: string
  dangerSoft: string
  info: string
  infoSoft: string
}

export const ownerTheme: Theme = {
  name: 'owner',
  bg: '#0A0F24',
  surface: '#121A3A',
  surfaceAlt: '#1A2450',
  border: '#26305C',
  primary: '#6C5CE7',
  primarySoft: '#241F5C',
  onPrimary: '#FFFFFF',
  text: '#F2F4FF',
  muted: '#8E97C4',
  success: '#22C55E',
  successSoft: '#0F2E1D',
  warning: '#F59E0B',
  warningSoft: '#33240A',
  danger: '#EF4444',
  dangerSoft: '#3A1414',
  info: '#38BDF8',
  infoSoft: '#0C2A3A',
}

export const kitchenTheme: Theme = {
  name: 'kitchen',
  bg: '#0B0B0C',
  surface: '#161618',
  surfaceAlt: '#1F1F23',
  border: '#2C2C31',
  primary: '#FF7A00',
  primarySoft: '#3A2208',
  onPrimary: '#0B0B0C',
  text: '#FFFFFF',
  muted: '#9A9AA3',
  success: '#22C55E',
  successSoft: '#0F2E1D',
  warning: '#F59E0B',
  warningSoft: '#33240A',
  danger: '#EF4444',
  dangerSoft: '#3A1414',
  info: '#38BDF8',
  infoSoft: '#0C2A3A',
}

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 }

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }
