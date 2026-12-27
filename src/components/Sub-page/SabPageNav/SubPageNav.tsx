import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import styled from 'styled-components';
import { menuItems } from '../../Navicaton';
import { PushPinIcon as PushPin } from '@phosphor-icons/react/dist/ssr';
import { motion } from 'framer-motion';
import { Helmet } from 'react-helmet-async';

const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';

const SubPageNav = () => {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);
  const currentPath = segments[0] || '';
  const subPath = segments[1] || '';

  const currentMenu = menuItems.find((item) => item.path === currentPath);
  const currentChild = currentMenu?.children.find((child) => child.path === subPath);

  if (!currentMenu) return null;

  const pageTitle = currentChild
    ? `${currentChild.label} | ${currentMenu.label} | 광혜원순복음교회`
    : `${currentMenu.label} | 광혜원순복음교회`;

  const normalizedPathname = normalizePath(location.pathname);

  return (
    <SubPageNavWrapper>
      <Helmet>
        <title>{pageTitle}</title>
      </Helmet>

      <SubPageNavTitleWrapper>
        <SubPageNavTitle>{currentMenu.label}</SubPageNavTitle>
      </SubPageNavTitleWrapper>

      <ChildLinkWrapper>
        {currentMenu.children.map((child, index) => {
          const targetPath = `/${currentMenu.path}${child.path ? `/${child.path}` : ''}`;
          const normalizedTarget = normalizePath(targetPath);

          return (
            <MotionNavLink
              key={child.path || 'root'}
              custom={index}
              variants={linkVariants}
              initial="hidden"
              animate="visible"
            >
              <NavLink
                to={targetPath}
                end={child.path === ''}
                className={({ isActive }) =>
                  isActive || normalizedPathname === normalizedTarget ? 'active' : ''
                }
                onClick={() => window.scrollTo(0, 0)}
              >
                <StyledPushPinIcon />
                {child.label}
              </NavLink>
            </MotionNavLink>
          );
        })}
      </ChildLinkWrapper>
    </SubPageNavWrapper>
  );
};

export default SubPageNav;

// 🔹 애니메이션 정의
const linkVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: (index: number) => ({
    opacity: 1,
    x: 0,
    transition: {
      delay: index * 0.1, // 순차적으로 등장
      duration: 0.3,
    },
  }),
};

const SubPageNavWrapper = styled.nav`
  position: sticky;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 16vw;
  border: 1px solid #ccc;
  border-radius: 6px;
  ${({ theme }) => theme.media.tablet} {
    left: 1%;
    width: 25vw;
    margin-top: 2vw;
  }

  ${({ theme }) => theme.media.mobile} {
    /* ✅ 블럭처럼 아래 요소와 겹치지 않도록 */
    width: 100%;
    border: none;
    border-radius: 0;
    margin: 0;
    padding-top: 5vw;
    padding-bottom: 8vw;
    left: 0;
  }
`;

const SubPageNavTitleWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  border-bottom: 1px solid #ccc;

  height: 3vw; /* 예: 60px 고정 */
  padding: 2vw 0;
  ${({ theme }) => theme.media.tablet} {
    padding: 3vw 0;
  }
`;

const SubPageNavTitle = styled.span`
  font-size: 2vw;

  ${({ theme }) => theme.media.tablet} {
    font-size: 4vw;
  }

  ${({ theme }) => theme.media.mobile} {
    font-size: 5vw;
  }
`;
const ChildLinkWrapper = styled.div`
  display: flex;
  flex-direction: column;
  font-size: 1vw;
  color: #444;
  font-weight: 500;
  width: 100%;
  padding: 1rem;
  box-sizing: border-box;

  ${({ theme }) => theme.media.tablet} {
    font-size: 2vw;
    padding: 0.5rem;
  }

  ${({ theme }) => theme.media.mobile} {
    padding-top: 0.5vw;
    font-size: 2.6vw;
    flex-direction: row;
    align-items: center;
    justify-content: center;
  }

  a {
    width: 100%;
    box-sizing: border-box;
    color: #444;
    text-decoration: none;
    transition: none;
    padding: 0.5rem 0.75rem;
    border-radius: 5px;
    display: flex;
    align-items: center;
    gap: 0.5rem;

    ${({ theme }) => theme.media.mobile} {
      width: auto;
      padding: 2.2vw;
    }

    &.active,
    &[aria-current='page'] {
      background-color: ${({ theme }) => theme.cardBgColor || '#2f4f75'};
      color: #fff;
      font-weight: 600;
    }

    &:hover:not(.active):not([aria-current='page']) {
      background: ${({ theme }) =>
        theme.cardBgColor ? `${theme.cardBgColor}33` : 'rgba(0, 0, 0, 0.08)'};
      color: #444;
    }
  }
`;

const MotionNavLink = styled(motion.div)`
  width: 100%; // ✅ 모션 래퍼도 가로 꽉 채우기
  box-sizing: border-box;
  border-radius: 5px;
  display: flex;
  align-items: center;
  margin-bottom: 0.5rem;

  ${({ theme }) => theme.media.mobile} {
    width: auto;
    justify-content: center;
    margin-left: 1vw;
  }
`;

const StyledPushPinIcon = styled(PushPin)`
  margin-right: 0.5rem; // 아이콘 오른쪽 여백

  ${({ theme }) => theme.media.mobile} {
    margin-right: 0;
  }
`;
