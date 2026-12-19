// nuber-token: 어떤 우리 앱에 token이 뭐라고 말하는지 알 수 있게 하기 위함
export const LOCALSTORAGE_TOKEN = 'LWA';

export const LOCATION_ADDRESS = '충북 진천군 광혜원면 화랑3길 17';

export function toUploadUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const raw = (process.env.REACT_APP_API_URL ?? '').trim();
  if (!/^https?:\/\//i.test(raw)) {
    return normalizedPath;
  }
  return `${raw.replace(/\/+$/, '')}${normalizedPath}`;
}

// src/constants/subPageBannerImages.ts    /images/SubPage/250923-SubPage-배너-담임목사-사진.png
export const SubPageBannerImages = {
  Pastor: process.env.PUBLIC_URL + '/images/SubPage/SubPageBanner/251013-2025-단체사진.jpg',
  School: process.env.PUBLIC_URL + '/images/SubPage/250923-SubPage-배너-주일학교.png',
  Worship: process.env.PUBLIC_URL + '/images/SubPage/250923-SubPage-배너-예배.png',
} as const;
