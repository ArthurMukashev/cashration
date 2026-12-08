import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';

interface OnboardingDialogProps {
  open: boolean;
  onClose: () => void;
}

const BALANCES = [
  {
    emoji: '🎯',
    color: '#2563eb',
    title: 'Дневной лимит',
    text: 'Сколько можно потратить сегодня на необязательное. Складывается из базового лимита и сдачи прошлых дней. Обязательные траты его не уменьшают.',
  },
  {
    emoji: '💰',
    color: '#0f766e',
    title: 'Фактический баланс',
    text: 'Сколько реальных денег осталось на счету: доходы минус все траты и минус отложенное в копилку.',
  },
  {
    emoji: '🏦',
    color: '#7c3aed',
    title: 'Копилка',
    text: 'Изолированная корзина накоплений. Снятие из копилки не увеличивает дневной лимит — деньги просто возвращаются на счёт.',
  },
];

export const OnboardingDialog = ({ open, onClose }: OnboardingDialogProps) => (
  <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
    <DialogTitle sx={{ pb: 1 }}>
      Три баланса — не путайте их
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        Короткое знакомство с механикой приложения.
      </Typography>
    </DialogTitle>
    <DialogContent>
      <Stack spacing={2} divider={<Divider flexItem />} sx={{ pt: 1 }}>
        {BALANCES.map((item) => (
          <Box key={item.title} sx={{ display: 'flex', gap: 2 }}>
            <Box
              sx={{
                width: 46,
                height: 46,
                flexShrink: 0,
                borderRadius: 2.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
                bgcolor: `${item.color}18`,
              }}
            >
              {item.emoji}
            </Box>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {item.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {item.text}
              </Typography>
            </Box>
          </Box>
        ))}
        <Chip
          label="Уход в минус не блокируется — это долг, который перейдёт на следующий день"
          color="warning"
          variant="outlined"
          sx={{ alignSelf: 'flex-start', height: 'auto', py: 0.75, '& .MuiChip-label': { whiteSpace: 'normal' } }}
        />
      </Stack>
    </DialogContent>
    <DialogActions sx={{ px: 3, pb: 3 }}>
      <Button onClick={onClose} variant="contained" size="large">
        Понятно, начать
      </Button>
    </DialogActions>
  </Dialog>
);
