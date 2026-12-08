import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Avatar from '@mui/material/Avatar';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import ButtonBase from '@mui/material/ButtonBase';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import TodayIcon from '@mui/icons-material/Today';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import SavingsIcon from '@mui/icons-material/Savings';
import PaymentsIcon from '@mui/icons-material/Payments';
import SettingsIcon from '@mui/icons-material/Settings';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { key: 'today', path: '/', icon: <TodayIcon /> },
  { key: 'calendar', path: '/calendar', icon: <CalendarMonthIcon /> },
  { key: 'savings', path: '/savings', icon: <SavingsIcon /> },
  { key: 'incomes', path: '/incomes', icon: <PaymentsIcon /> },
  { key: 'settings', path: '/settings', icon: <SettingsIcon /> },
] as const;

export const Layout = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

  const activeIndex = NAV_ITEMS.findIndex((item) =>
    item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path),
  );

  const handleLogout = async () => {
    setMenuAnchor(null);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          bgcolor: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
          color: 'text.primary',
        }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ minHeight: { xs: 62, md: 72 }, gap: 1 }}>
            <ButtonBase
              onClick={() => navigate('/')}
              sx={{ borderRadius: 3, px: 0.5, py: 0.5, gap: 1.25 }}
            >
              <Box
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: 2.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: 20,
                  background: 'linear-gradient(135deg, #2563eb 0%, #0f766e 100%)',
                  boxShadow: '0 10px 24px -12px rgba(37, 99, 235, 0.8)',
                }}
              >
                ₽
              </Box>
              <Box sx={{ textAlign: 'left', display: { xs: 'none', sm: 'block' } }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
                  {t('app.name')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('app.tagline')}
                </Typography>
              </Box>
            </ButtonBase>

            {!isMobile ? (
              <Tabs
                value={activeIndex === -1 ? false : activeIndex}
                onChange={(_, value: number) => navigate(NAV_ITEMS[value].path)}
                sx={{ ml: 3 }}
                aria-label="Основная навигация"
              >
                {NAV_ITEMS.map((item) => (
                  <Tab
                    key={item.key}
                    icon={item.icon}
                    iconPosition="start"
                    label={t(`nav.${item.key}`)}
                    aria-label={t(`nav.${item.key}`)}
                  />
                ))}
              </Tabs>
            ) : null}

            <Box sx={{ flexGrow: 1 }} />

            <IconButton
              onClick={(event) => setMenuAnchor(event.currentTarget)}
              aria-label="Меню пользователя"
              size="small"
            >
              <Avatar
                sx={{
                  width: 38,
                  height: 38,
                  bgcolor: 'primary.main',
                  fontSize: 16,
                  fontWeight: 700,
                }}
              >
                {user?.email?.[0]?.toUpperCase() ?? '?'}
              </Avatar>
            </IconButton>
            <Menu
              anchorEl={menuAnchor}
              open={Boolean(menuAnchor)}
              onClose={() => setMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{ paper: { sx: { mt: 1, minWidth: 240, borderRadius: 3 } } }}
            >
              <Box sx={{ px: 2, py: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Вы вошли как
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, wordBreak: 'break-all' }}>
                  {user?.email}
                </Typography>
              </Box>
              <Divider />
              <MenuItem onClick={handleLogout}>
                <LogoutIcon fontSize="small" sx={{ mr: 1 }} />
                {t('common.logout')}
              </MenuItem>
            </Menu>
          </Toolbar>
        </Container>
      </AppBar>

      <Box
        component="main"
        sx={{ flexGrow: 1, py: { xs: 2.5, md: 4 }, pb: { xs: 12, md: 5 } }}
      >
        <Container maxWidth="lg">
          <Outlet />
        </Container>
      </Box>

      {isMobile ? (
        <Paper
          elevation={0}
          sx={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1100,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'rgba(255,255,255,0.96)',
            backdropFilter: 'blur(14px)',
          }}
        >
          <BottomNavigation
            showLabels
            value={activeIndex === -1 ? false : activeIndex}
            onChange={(_, value: number) => navigate(NAV_ITEMS[value].path)}
            sx={{ bgcolor: 'transparent', height: 68 }}
          >
            {NAV_ITEMS.map((item) => (
              <BottomNavigationAction
                key={item.key}
                icon={item.icon}
                label={t(`nav.${item.key}`)}
                aria-label={t(`nav.${item.key}`)}
              />
            ))}
          </BottomNavigation>
        </Paper>
      ) : null}
    </Box>
  );
};
