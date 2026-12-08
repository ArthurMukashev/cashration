import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import CircularProgress from '@mui/material/CircularProgress';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { AuthShell } from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';

const schema = z
  .object({
    email: z.string().min(1, 'Введите email').email('Некорректный email'),
    password: z.string().min(8, 'Минимум 8 символов'),
    confirm: z.string().min(1, 'Повторите пароль'),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: 'Пароли не совпадают',
  });

type FormValues = z.infer<typeof schema>;

export const RegisterPage = () => {
  const { register } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await register({ email: values.email, password: values.password });
      notify('Аккаунт создан. Настройте лимит и добавьте доход');
      navigate('/', { replace: true });
    } catch (submitError) {
      setError(apiErrorMessage(submitError, 'Не удалось зарегистрироваться'));
    }
  });

  return (
    <AuthShell
      title="Регистрация"
      subtitle="Создайте аккаунт — категории и настройки по умолчанию уже готовы."
      footer={
        <Typography variant="body2" color="text.secondary">
          Уже есть аккаунт?{' '}
          <Link component={RouterLink} to="/login" sx={{ fontWeight: 700 }}>
            Войти
          </Link>
        </Typography>
      }
    >
      <Stack component="form" spacing={2.25} onSubmit={onSubmit} noValidate>
        <Controller
          name="email"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              fullWidth
              label="Email"
              type="email"
              autoComplete="email"
              error={Boolean(errors.email)}
              helperText={errors.email?.message}
            />
          )}
        />
        <Controller
          name="password"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              fullWidth
              label="Пароль"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              error={Boolean(errors.password)}
              helperText={errors.password?.message ?? 'Минимум 8 символов'}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                      onClick={() => setShowPassword((value) => !value)}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
          )}
        />
        <Controller
          name="confirm"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              fullWidth
              label="Повторите пароль"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              error={Boolean(errors.confirm)}
              helperText={errors.confirm?.message}
            />
          )}
        />

        {error ? <Alert severity="error">{error}</Alert> : null}

        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={isSubmitting}
          startIcon={isSubmitting ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          Создать аккаунт
        </Button>
        <Typography variant="caption" color="text.secondary" align="center">
          Регистрируясь, вы получаете базовый лимит 1 000 ₽/день и системные категории.
        </Typography>
      </Stack>
    </AuthShell>
  );
};
