import { useEffect, useCallback } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout, message } from 'antd';
import { useStore } from './store';
import { initSocket, getSocket, disconnectSocket } from './socket';
import { authAPI } from './api';
import LayoutComponent from './components/Layout';
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import DashboardPage from './pages/Dashboard';
import LibraryPage from './pages/Library';
import BooksPage from './pages/BooksPage';
import BattlePage from './pages/BattlePage';
import TradePage from './pages/TradePage';
import GuildPage from './pages/GuildPage';
import DailyPage from './pages/DailyPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ReportPage from './pages/ReportPage';
import ProfilePage from './pages/ProfilePage';

const { Content } = Layout;

function App() {
  const { user, token, setUser, setToken, addAnnouncement, addOnlineUser, removeOnlineUser } =
    useAppStore();

  const loadUser = useCallback(async () => {
    if (token) {
      try {
        const userData = await authAPI.getCurrentUser();
        setUser(userData as any);
        initSocket(token);
        setupSocketListeners();
      } catch (error) {
        console.error('Failed to load user:', error);
        setToken(null);
        setUser(null);
      }
    }
  }, [token, setUser, setToken]);

  const setupSocketListeners = useCallback(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.on('global:announcement', (data: any) => {
      addAnnouncement(data);
      message.info(data.message);
    });

    socket.on('global:trade', (data: any) => {
      if (data.type === 'completed') {
        message.success(`📚 ${data.bookTitle} 已被 ${data.buyerName} 购买！`);
      }
    });

    socket.on('user:online', (data: any) => {
      addOnlineUser(data.userId);
    });

    socket.on('user:offline', (data: any) => {
      removeOnlineUser(data.userId);
    });

    socket.on('matchmaking:matched', (data: any) => {
      message.success('匹配成功！正在进入对战...');
      setTimeout(() => {
        window.location.href = `/battle/${data.battleId}`;
      }, 1000);
    });

    socket.on('matchmaking:timeout', () => {
      message.warning('匹配超时，请稍后再试');
    });

    socket.on('battle:ended', (data: any) => {
      if (data.winner) {
        message.success(`对战结束！${data.finalScores.player1} : ${data.finalScores.player2}`);
      }
    });

    socket.on('error', (error: any) => {
      message.error(error.message || '发生错误');
    });
  }, [addAnnouncement, addOnlineUser, removeOnlineUser]);

  useEffect(() => {
    loadUser();

    return () => {
      disconnectSocket();
    };
  }, [loadUser]);

  if (!token) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <LayoutComponent />
      <Layout>
        <Content style={{ padding: '24px' }}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/library/:id" element={<LibraryPage />} />
            <Route path="/books" element={<BooksPage />} />
            <Route path="/battle" element={<BattlePage />} />
            <Route path="/battle/:id" element={<BattlePage />} />
            <Route path="/trade" element={<TradePage />} />
            <Route path="/guild" element={<GuildPage />} />
            <Route path="/daily" element={<DailyPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/reports" element={<ReportPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

export default App;
