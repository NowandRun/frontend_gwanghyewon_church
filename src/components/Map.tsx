import React from 'react';
import { RouteObject } from 'react-router-dom';
import {
  Home,
  Info,
  Greeting,
  Minister,
  Guide,
  Location,
  Youth,
  Elementary,
  Students,
  YoungAdult,
  Broadcast,
  Worship,
  Friday,
  Special,
  Group,
  NewPeople,
  NewPeopleWorship,
  Upbringing,
  Baptism,
  Service,
  News,
  Tidings,
  Album,
  Bulletin,
  Offering,
  Online,
  VideoDetail,
} from '../components/pageImports';

// ✅ 각 페이지를 key-value 형태로 정리
export const componentMap: Record<string, React.ComponentType<any>> = {
  '/': Home,

  'info': Info,
  'info/': Greeting,
  'info/minister': Minister,
  'info/guide': Guide,
  'info/location': Location,

  'youth': Youth,
  'youth/': Elementary,
  'youth/students': Students,
  'youth/young-adult': YoungAdult,

  'broadcast': Broadcast,
  'broadcast/': Worship,
  'broadcast/friday': Friday,
  'broadcast/special': Special,

  'group': Group,
  'group/': NewPeople,
  'group/worship': NewPeopleWorship,
  'group/nurture': Upbringing,
  'group/baptism': Baptism,
  'group/ministration': Service,

  'news': News,
  'news/': Tidings,
  'news/album': Album,
  'news/bulletin': Bulletin,

  'offering': Offering,
  'offering/': Online,
};

export function generateRoutes(menuItems: any[], parentPath = '', isAdmin = false): RouteObject[] {
  return menuItems.map((menu: any) => {
    const cleanPath = (menu.path ?? '').replace(/^\/+/, '');
    const fullPath = parentPath ? `${parentPath}/${cleanPath}` : cleanPath;

    // 관리자 메뉴: component 직접 지정
    if (isAdmin && menu.component) {
      const Component = menu.component;
      return cleanPath === ''
        ? { index: true, element: <Component /> }
        : { path: cleanPath, element: <Component /> };
    }

    // 일반 페이지: index 라우트 처리
    if (cleanPath === '') {
      const IndexComponent = componentMap[`${parentPath}/`] || componentMap[parentPath];
      return {
        index: true,
        element: IndexComponent ? <IndexComponent /> : undefined,
      };
    }

    const Component =
      componentMap[fullPath] || componentMap[`${fullPath}/`] || componentMap[cleanPath];

    if (menu.children && menu.children.length > 0) {
      const children = generateRoutes(menu.children, fullPath, isAdmin);

      if (!isAdmin && cleanPath === 'broadcast') {
        children.push(
          { path: ':videoId', element: <VideoDetail /> },
          { path: 'friday/:videoId', element: <VideoDetail /> },
          { path: 'special/:videoId', element: <VideoDetail /> },
        );
      }

      return {
        path: cleanPath,
        element: Component ? <Component /> : undefined,
        children,
      };
    }

    return {
      path: cleanPath,
      element: Component ? <Component /> : undefined,
    };
  });
}
