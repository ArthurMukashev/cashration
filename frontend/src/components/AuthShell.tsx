import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

const HIGHLIGHTS = [
  { emoji: '🎯', title: 'Дневной лимит', text: 'База + сдача прошлых дней' },
  { emoji: '💰', title: 'Реальный баланс', text: 'Доходы минус все траты' },
  { emoji: '🏦', title: 'Копилка', text: 'Накопления отдельно от лимита' },
];

export const AuthShell = ({ title, subtitle, children, footer }: AuthShellProps) => (
  <Box
    sx={{
      minHeight: '100vh',
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', md: '1.05fr 1fr' },
      bgcolor: 'background.default',
    }}
  >
    <Box
      sx={{
        display: { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        justifyContent: 'space-between',
        p: 7,
        color: '#fff',
        position: 'relative',
        overflow: 'hidden',
        background: 'linear-gradient(145deg, #1e3a8a 0%, #2563eb 45%, #0f766e 100%)',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          width: 520,
          height: 520,
          borderRadius: '50%',
          top: -180,
          right: -160,
          background: 'radial-gradient(circle, rgba(255,255,255,0.22) 0%, transparent 70%)',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          width: 380,
          height: 380,
          borderRadius: '50%',
          bottom: -160,
          left: -120,
          background: 'radial-gradient(circle, rgba(16,185,129,0.3) 0%, transparent 70%)',
        }}
      />

      <Box sx={{ position: 'relative' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 6 }}>
          <Box
            sx={{
              width: 46,
              height: 46,
              borderRadius: 2.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'rgba(255,255,255,0.16)',
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            ₽
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            ДэйлиЛимит
          </Typography>
        </Box>
        <Typography variant="h2" sx={{ fontSize: { md: 44, lg: 52 }, maxWidth: 480, mb: 2 }}>
          Тратьте осознанно. Сдача копится сама.
        </Typography>
        <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.78)', maxWidth: 440 }}>
          Дневной лимит на необязательные траты, реальный баланс и отдельная копилка — три
          независимых баланса в одном приложении.
        </Typography>
      </Box>

      <Stack spacing={2} sx={{ position: 'relative', maxWidth: 420 }}>
        {HIGHLIGHTS.map((item) => (
          <Box key={item.title} sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'rgba(255,255,255,0.14)',
                fontSize: 20,
              }}
            >
              {item.emoji}
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {item.title}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.68)' }}>
                {item.text}
              </Typography>
            </Box>
          </Box>
        ))}
      </Stack>
    </Box>

    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: { xs: 2.5, sm: 5, md: 7 },
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 430 }}>
        <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.25, mb: 4 }}>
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
              background: 'linear-gradient(135deg, #2563eb 0%, #0f766e 100%)',
            }}
          >
            ₽
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            ДэйлиЛимит
          </Typography>
        </Box>

        <Typography variant="h4" component="h1" sx={{ mb: 0.5 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {subtitle}
        </Typography>

        {children}

        <Divider sx={{ my: 3 }} />
        {footer}
      </Box>
    </Box>
  </Box>
);
