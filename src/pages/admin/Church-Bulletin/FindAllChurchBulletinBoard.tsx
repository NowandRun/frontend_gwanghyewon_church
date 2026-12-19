import React, { useState } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import {
  DELETE_CHURCH_BULLETIN_BOARD,
  FIND_ALL_CHURCH_BULLETIN_BOARD_QUERY,
} from '../../../types/grapql_call';

const UPLOAD_BASE_URL = (process.env.REACT_APP_API_URL ?? '').replace(/\/+$/, '');

interface IChurchBulletinBoard {
  id: number;
  title: string;
  author: string;
  thumbnailUrl: string | null;
  fileUrls: string[] | null;
  createdAt: string;
}

interface IGetChurchBulletinBoardData {
  findAllChurchBulletinBoard: {
    ok: boolean;
    error?: string;
    results: IChurchBulletinBoard[];
    totalPages: number;
    totalResults: number;
  };
}

function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return UPLOAD_BASE_URL ? `${UPLOAD_BASE_URL}${normalizedPath}` : normalizedPath;
}

function ChurchBulletinBoard() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');

  const itemsPerPage = 12;

  const { data, loading, error, refetch } = useQuery<IGetChurchBulletinBoardData>(
    FIND_ALL_CHURCH_BULLETIN_BOARD_QUERY,
    {
      variables: {
        input: { page: currentPage, take: itemsPerPage, search: searchKeyword },
      },
      fetchPolicy: 'network-only',
    },
  );

  const response = data?.findAllChurchBulletinBoard;
  const boards = response?.results ?? [];
  const totalPages = response?.totalPages ?? 1;
  const totalResults = response?.totalResults ?? 0;

  const [deleteChurchBulletinBoardMutation, { loading: isDeleting }] = useMutation(
    DELETE_CHURCH_BULLETIN_BOARD,
    {
      onCompleted: async (res) => {
        const result = res?.deleteChurchBulletinBoard;
        if (result?.ok) {
          alert('성공적으로 삭제되었습니다.');
          const remainingCount = boards.length - selectedIds.length;
          setSelectedIds([]);
          if (remainingCount <= 0 && currentPage > 1) {
            setCurrentPage((prev) => prev - 1);
          } else {
            await refetch();
          }
        } else {
          alert(`삭제 실패: ${result?.error || '알 수 없는 오류'}`);
        }
      },
      onError: (err) => {
        alert(`삭제 중 오류가 발생했습니다: ${err.message}`);
      },
    },
  );

  const handleDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`선택한 ${selectedIds.length}개의 항목을 삭제하시겠습니까?`)) return;

    try {
      await deleteChurchBulletinBoardMutation({
        variables: {
          input: { ids: selectedIds },
        },
      });
    } catch {
      // onError에서 안내
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchKeyword(searchInput.trim());
    setCurrentPage(1);
  };

  const handleReset = () => {
    setSearchInput('');
    setSearchKeyword('');
    setCurrentPage(1);
  };

  if (loading && !data) return <Container>데이터를 불러오는 중입니다...</Container>;
  if (error) return <Container>에러가 발생했습니다: {error.message}</Container>;

  const isAllSelected =
    boards.length > 0 && boards.every((board) => selectedIds.includes(board.id));

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    if (isAllSelected) {
      const currentPageIds = new Set(boards.map((b) => b.id));
      setSelectedIds((prev) => prev.filter((id) => !currentPageIds.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...boards.map((b) => b.id)])));
    }
  };

  return (
    <Container>
      <Header>
        <div>
          <h2>교회주보 관리</h2>
          <p>선택된 항목: {selectedIds.length}개</p>
        </div>
        <SearchWrapper onSubmit={handleSearch}>
          <SearchInput
            placeholder="주보 제목 검색"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <SearchButton type="submit">검색</SearchButton>
          {searchKeyword && (
            <ResetButton
              type="button"
              onClick={handleReset}
            >
              초기화
            </ResetButton>
          )}
        </SearchWrapper>

        <ButtonGroup>
          <DeleteButton
            type="button"
            disabled={selectedIds.length === 0 || isDeleting}
            onClick={handleDelete}
          >
            {isDeleting ? '삭제 중...' : '선택 삭제'}
          </DeleteButton>
          <WriteButton
            type="button"
            onClick={() => navigate('/admin/church-bulletin/create')}
          >
            새 글 작성
          </WriteButton>
        </ButtonGroup>
      </Header>

      <TableContainer>
        <StyledTable>
          <thead>
            <tr>
              <th style={{ width: '50px' }}>
                <input
                  type="checkbox"
                  onChange={toggleAll}
                  checked={isAllSelected}
                />
              </th>
              <th style={{ width: '80px' }}>번호</th>
              <th>제목</th>
              <th style={{ width: '120px' }}>작성자</th>
              <th style={{ width: '120px' }}>작성일</th>
              <th style={{ width: '100px' }}>첨부된 파일</th>
              <th style={{ width: '100px' }}>관리</th>
            </tr>
          </thead>
          <tbody>
            {boards.map((board, index) => {
              const displayNum =
                totalResults > 0
                  ? totalResults - ((currentPage - 1) * itemsPerPage + index)
                  : boards.length - index;
              const thumbSrc = resolveMediaUrl(board.thumbnailUrl);

              return (
                <tr
                  key={board.id}
                  className={selectedIds.includes(board.id) ? 'selected' : ''}
                >
                  <td className="center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(board.id)}
                      onChange={() => toggleSelect(board.id)}
                    />
                  </td>
                  <td className="center">{displayNum}</td>
                  <td className="title-cell">
                    {thumbSrc && (
                      <SmallThumb
                        src={thumbSrc}
                        alt={`${board.title} 썸네일`}
                      />
                    )}
                    <span>{board.title}</span>
                  </td>
                  <td className="center">{board.author}</td>
                  <td className="center">{new Date(board.createdAt).toLocaleDateString()}</td>
                  <td className="center">
                    <TitleGroup>
                      <FileStatusBadge>
                        {board.fileUrls && board.fileUrls.length > 0 ? '⭕' : '❌'}
                      </FileStatusBadge>
                    </TitleGroup>
                  </td>
                  <td className="center">
                    <EditButton
                      type="button"
                      onClick={() => navigate(`/admin/church-bulletin/edit/${board.id}`)}
                    >
                      수정
                    </EditButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </StyledTable>

        {boards.length === 0 && !loading && (
          <EmptyMsg>
            {searchKeyword
              ? `"${searchKeyword}"에 대한 검색 결과가 없습니다.`
              : '등록된 데이터가 없습니다.'}
          </EmptyMsg>
        )}
      </TableContainer>

      {boards.length > 0 && totalPages > 1 && (
        <Pagination>
          <PageBtn
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((prev) => prev - 1)}
          >
            &lt;
          </PageBtn>

          {[...Array(totalPages)].map((_, i) => (
            <PageNum
              key={i}
              type="button"
              $active={currentPage === i + 1}
              onClick={() => setCurrentPage(i + 1)}
            >
              {i + 1}
            </PageNum>
          ))}

          <PageBtn
            type="button"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((prev) => prev + 1)}
          >
            &gt;
          </PageBtn>
        </Pagination>
      )}
    </Container>
  );
}

export default ChurchBulletinBoard;

const SearchWrapper = styled.form`
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f8f9fa;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid #dee2e6;
  margin-bottom: 2px;
`;
const SearchInput = styled.input`
  border: none;
  background: transparent;
  outline: none;
  font-size: 14px;
  width: 180px;
  &::placeholder {
    color: #adb5bd;
  }
`;
const SearchButton = styled.button`
  background: #495057;
  color: white;
  border: none;
  padding: 5px 12px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  &:hover {
    background: #343a40;
  }
`;
const ResetButton = styled.button`
  background: none;
  border: none;
  color: #868e96;
  font-size: 13px;
  text-decoration: underline;
  cursor: pointer;
  padding: 0 4px;
  &:hover {
    color: #212529;
  }
`;
const Container = styled.div`
  padding: 40px;
  max-width: 1200px;
  margin: 0 auto;
`;
const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 24px;
  p {
    font-size: 13px;
    color: #2f80ed;
    margin-top: 4px;
    font-weight: 600;
  }
`;
const ButtonGroup = styled.div`
  display: flex;
  gap: 10px;
`;
const WriteButton = styled.button`
  padding: 10px 18px;
  background: #2f80ed;
  color: white;
  border-radius: 4px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  &:hover {
    opacity: 0.85;
  }
`;
const DeleteButton = styled(WriteButton)`
  background: #fff;
  color: #eb5757;
  border: 1px solid #eb5757;
  &:hover {
    background: #fff5f5;
    opacity: 1;
  }
  &:disabled {
    border-color: #eee;
    color: #ccc;
    cursor: not-allowed;
  }
`;
const EditButton = styled.button`
  padding: 4px 10px;
  background: #f2f2f2;
  border: 1px solid #ddd;
  border-radius: 3px;
  font-size: 13px;
  color: #555;
  cursor: pointer;
  &:hover {
    background: #e0e0e0;
    color: #333;
  }
`;
const TableContainer = styled.div`
  width: 100%;
  background: white;
  border-radius: 8px;
  border-top: 2px solid #333;
`;
const StyledTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  th {
    background: #f8f9fa;
    padding: 15px;
    border-bottom: 1px solid #eee;
    font-size: 14px;
  }
  td {
    padding: 12px 15px;
    border-bottom: 1px solid #eee;
    font-size: 14px;
    transition: background 0.2s;
  }
  tr.selected td {
    background: #f0f7ff;
  }
  .center {
    text-align: center;
  }
  .title-cell {
    display: flex;
    align-items: center;
    gap: 12px;
  }
`;
const SmallThumb = styled.img`
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 4px;
`;
const EmptyMsg = styled.div`
  text-align: center;
  padding: 80px 0;
  color: #999;
`;
const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
`;
const FileStatusBadge = styled.span`
  font-size: 15px;
`;
const Pagination = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin-top: 30px;
`;
const PageBtn = styled.button`
  padding: 5px 10px;
  border: 1px solid #ddd;
  background: #fff;
  cursor: pointer;
  border-radius: 4px;
  &:disabled {
    color: #ccc;
    cursor: not-allowed;
  }
`;
const PageNum = styled.button<{ $active: boolean }>`
  padding: 5px 10px;
  border: 1px solid ${(props) => (props.$active ? '#2f80ed' : '#ddd')};
  background: ${(props) => (props.$active ? '#2f80ed' : '#fff')};
  color: ${(props) => (props.$active ? '#fff' : '#333')};
  font-weight: ${(props) => (props.$active ? '700' : '400')};
  cursor: pointer;
  border-radius: 4px;
  &:hover {
    background: ${(props) => (props.$active ? '#2f80ed' : '#f8f9fa')};
  }
`;
