import { Layout, Menu, Avatar, Badge, Dropdown } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAppStore } from '../store';
import { disconnectSocket } from '../socket';
import {
  DashboardOutlined,
  BookOutlined,
  ThunderboltOutlined,
  ShopOutlined,
  TeamOutlined,
  CalendarOutlined,
  TrophyOutlined,
  FileTextOutlined,
  UserOutlined,
  LogoutOutlined,
  BellOutlined,
} from '@ant-design/icons';

const { Header, Sider } = Layout;

const menuItems = [
  {
    key: '/',
    icon: <DashboardOutlined />,
    label: '总览',
  },
  {
    key: '/library',
    icon: <BookOutlined />,
    label: '图书馆',
  },
  {
    key: '/books',
    icon: <BookOutlined />,
    label: '藏书阁',
  },
  {
    key: '/battle',
    icon: <ThunderboltOutlined />,
    label: '学术竞赛',
  },
  {
    key: '/trade',
    icon: <ShopOutlined />,
    label: '交易市场',
  },
  {
    key: '/guild',
    icon: <TeamOutlined />,
    label: '公会',
  },
  {
    key: '/daily',
    icon: <CalendarOutlined />,
    label: '每日事件',
  },
  {
    key: '/leaderboard',
    icon: <TrophyOutlined />,
    label: '排行榜',
  },
  {
    key: '/reports',
    icon: <FileTextOutlined />,
    label: '运营报告',
  },
];

export default function LayoutComponent({ children }: { children?: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, announcements } = useAppStore();

  const handleLogout = () => {
    logout();
    disconnectSocket();
    navigate('/login');
  };

  const userMenu = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人中心',
      onClick: () => navigate('/profile'),
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  const notificationMenu = announcements.slice(-10).map((item, index) => ({
    key: index.toString(),
    label: (
      <div>
        <div style={{ fontWeight: 'bold' }}>{item.type}</div>
        <div style={{ color: '#666', fontSize: '12px' }}>{item.message}</div>
      </div>
    ),
  }));

  return (
    <>
      <Sider width={220} theme="dark" style={{ position: 'fixed', height: '100vh', left: 0 }}>
        <div style={{ padding: '20px', textAlign: 'center', color: 'white', fontSize: '18px', fontWeight: 'bold' }}>
          📚 魔法图书馆
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ height: '100%', borderRight: 0 }}
        />
      </Sider>

      <Header
        style={{
          padding: '0 24px',
          background: 'white',
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          marginLeft: 220,
        }}
      >
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
          <Dropdown
            menu={{ items: notificationMenu }}
            placement="bottomRight"
            trigger={['click']}
          >
            <Badge count={announcements.length} size="small">
              <BellOutlined style={{ fontSize: '20px', cursor: 'pointer' }} />
            </Badge>
          </Dropdown>

          {user && (
            <Dropdown menu={{ items: userMenu }} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                <Avatar src={user.avatar} size="small">
                  {user.username.charAt(0)}
                </Avatar>
                <div>
                  <div style={{ fontWeight: 'bold' }}>{user.username}</div>
                  <div style={{ fontSize: '12px', color: '#666' }}>
                    Lv.{user.level} · {user.reputation} 声望
                  </div>
                </div>
              </div>
            </Dropdown>
          )}
        </div>
      </Header>
    </>
  );
}
