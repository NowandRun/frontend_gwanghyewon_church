import { UserRole } from '../gql/graphql';

export type AuthErrorReason = 'EXPIRED' | 'INVALID' | 'IDLE_TIMEOUT' | null;

export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:4000';

export type ServerAuthReason =
  | 'TOKEN_EXPIRED'
  | 'INVALID_TOKEN'
  | 'NO_TOKEN'
  | 'USER_NOT_FOUND'
  | 'FORBIDDEN'
  | 'IDLE_TIMEOUT';

export interface AuthMe {
  id: number;
  userId: string;
  role: UserRole;
}

export interface MenuItem {
  path: string;
  subtitle?: string;
  label: string;
  component?: React.ComponentType<any>; // ✅ component 추가
  children?: MenuItem[];
  isAdmin?: boolean; // 관리자 메뉴인지 여부
}

interface Thumbnail {
  url: string;
}

// src/types/types.ts
export interface IGetPlaylist {
  id: string;
  snippet: {
    title: string;
    description: string;
    publishedAt: string;
    thumbnails: {
      default: { url: string };
      medium: { url: string };
      high: { url: string };
    };
  };
  contentDetails: {
    itemCount: number;
  };
  videos?: Video[]; // 각 재생목록 영상 저장
}

export interface Video {
  id: string; // playlistItemId
  videoId?: string; // ✅ 우리가 추가하는 필드
  snippet: {
    title: string;
    description: string;
    publishedAt: string;
    thumbnails: {
      default?: { url: string };
      medium?: { url: string };
      high?: { url: string };
      maxres?: Thumbnail; // ✅ 추가
    };
    resourceId: {
      kind: string;
      videoId: string;
    };
  };
}

export interface MainVideos {
  sunday: Video[];
  friday: Video[];
}

// src/constants/subPageBannerImages.ts    /images/SubPage/250923-SubPage-배너-담임목사-사진.png
export const SubPageBannerImages = {
  Pastor: process.env.PUBLIC_URL + '/images/SubPage/SubPageBanner/251013-2025-단체사진.jpg',
  School: process.env.PUBLIC_URL + '/images/SubPage/250923-SubPage-배너-주일학교.png',
  Worship: process.env.PUBLIC_URL + '/images/SubPage/250923-SubPage-배너-예배.png',
} as const;

// 타입은 객체의 key를 그대로 활용
export type SubPageBannerImageKey = keyof typeof SubPageBannerImages;

// 공통 타입은 그대로 둡니다.
export type BoardBlock =
  | { id: string; type: 'text'; content: string; selected?: boolean }
  | {
      id: string;
      type: 'image';
      file: File;
      previewUrl: string;
      fileName: string;
      isThumbnail?: boolean;
      selected?: boolean;
    }
  | {
      id: string;
      type: 'video';
      url: string;
      isVideoShorts?: boolean; // 🚀 여기에 추가!
      selected?: boolean;
    };

// 🚀 영상이 필요 없는 모듈에서 사용 (type이 'video'인 것만 제외)
export type NoVideoBoardBlock = Exclude<BoardBlock, { type: 'video' }>;

// 2. 확장 블록 타입 정의
export type VideoBlock = {
  id: string;
  type: 'video';
  url: string;
  selected?: boolean;
};

export enum BoardType {
  CHURCH_INFORMATION = 'CHURCH_INFORMATION',
  CHURCH_ALBUM = 'CHURCH_ALBUM',
  CHURCH_BULLETIN = 'CHURCH_BULLETIN',
  CHURCH_MAIN_POPUP = 'CHURCH_MAIN_POPUP',
}
