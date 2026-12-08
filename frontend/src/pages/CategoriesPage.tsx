import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';
import Grid from '@mui/material/Grid';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlinedIcon from '@mui/icons-material/UnarchiveOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import { PageHeader } from '../components/PageHeader';
import { CategoryAvatar } from '../components/CategoryAvatar';
import { useCategories, useCreateCategory, useUpdateCategory } from '../api/hooks';
import { useFeedback } from '../context/FeedbackContext';
import { apiErrorMessage } from '../api/client';
import type { Category } from '../types';

const categorySchema = z.object({
  name: z.string().min(1, 'Введите название').max(100, 'Не больше 100 символов'),
  icon: z.string().max(8, 'Один эмодзи'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Выберите цвет'),
  affects_limit: z.boolean(),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

interface CategoryDialogProps {
  open: boolean;
  initial: Category | null;
  onClose: () => void;
}

const CategoryDialog = ({ open, initial, onClose }: CategoryDialogProps) => {
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const { notify } = useFeedback();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const resetKey = useRef('');

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', icon: '🏷️', color: '#2563eb', affects_limit: true },
  });

  useEffect(() => {
    if (!open) {
      resetKey.current = '';
      return;
    }
    const key = initial?.id ?? 'new';
    if (resetKey.current === key) {
      return;
    }
    resetKey.current = key;
    setSubmitError(null);
    reset({
      name: initial?.name ?? '',
      icon: initial?.icon ?? '🏷️',
      color: initial?.color ?? '#2563eb',
      affects_limit: initial?.affects_limit ?? true,
    });
  }, [open, initial, reset]);

  const name = watch('name');
  const icon = watch('icon');
  const color = watch('color');

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const payload = {
        name: values.name.trim(),
        icon: values.icon.trim() || '🏷️',
        color: values.color,
        affects_limit: values.affects_limit,
      };
      if (initial) {
        await updateMutation.mutateAsync({ id: initial.id, input: payload });
        notify('Категория обновлена');
      } else {
        await createMutation.mutateAsync(payload);
        notify('Категория создана');
      }
      onClose();
    } catch (error) {
      setSubmitError(apiErrorMessage(error, 'Не удалось сохранить категорию'));
    }
  });

  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{initial ? 'Изменить категорию' : 'Новая категория'}</DialogTitle>
      <Box component="form" onSubmit={submit} noValidate>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                p: 2,
                borderRadius: 3,
                bgcolor: '#f8fafc',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <CategoryAvatar category={{ name: name || 'Категория', icon, color }} size={52} />
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {name || 'Название категории'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Предпросмотр
                </Typography>
              </Box>
            </Box>

            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  autoFocus
                  fullWidth
                  label="Название"
                  error={Boolean(errors.name)}
                  helperText={errors.name?.message}
                />
              )}
            />

            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Controller
                  name="icon"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Иконка (эмодзи)"
                      error={Boolean(errors.icon)}
                      helperText={errors.icon?.message}
                    />
                  )}
                />
              </Grid>
              <Grid item xs={6}>
                <Controller
                  name="color"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="color"
                      label="Цвет"
                      InputLabelProps={{ shrink: true }}
                      inputProps={{ style: { height: 32, padding: 0, cursor: 'pointer' } }}
                    />
                  )}
                />
              </Grid>
            </Grid>

            <Controller
              name="affects_limit"
              control={control}
              render={({ field }) => (
                <Box>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={field.value}
                        onChange={(event) => field.onChange(event.target.checked)}
                      />
                    }
                    label="Влияет на дневной лимит"
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    Если выключить, траты категории станут обязательными: они уменьшают реальный
                    баланс, но не дневной лимит. Пересчёт леджера произойдёт автоматически.
                  </Typography>
                </Box>
              )}
            />

            {initial?.is_system ? (
              <Alert severity="info" icon={<CategoryOutlinedIcon />}>
                Системную категорию нельзя удалить, но можно архивировать и редактировать.
              </Alert>
            ) : null}

            {submitError ? <Alert severity="error">{submitError}</Alert> : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} color="inherit" disabled={busy}>
            Отмена
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={busy}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            Сохранить
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export const CategoriesPage = () => {
  const { notify } = useFeedback();
  const [includeArchived, setIncludeArchived] = useState(false);
  const { data: categories = [], isLoading } = useCategories(includeArchived);
  const updateMutation = useUpdateCategory();
  const [dialog, setDialog] = useState<{ open: boolean; category: Category | null }>({
    open: false,
    category: null,
  });
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const toggleArchive = async (category: Category) => {
    setArchivingId(category.id);
    try {
      await updateMutation.mutateAsync({
        id: category.id,
        input: { archived: !category.archived },
      });
      notify(category.archived ? 'Категория восстановлена' : 'Категория архивирована');
    } catch (error) {
      notify(apiErrorMessage(error, 'Не удалось изменить категорию'), 'error');
    } finally {
      setArchivingId(null);
    }
  };

  const active = categories.filter((item) => !item.archived);
  const archived = categories.filter((item) => item.archived);

  return (
    <>
      <PageHeader
        title="Категории"
        subtitle="Флаг «влияет на дневной лимит» определяет, уменьшает ли трата дневной остаток."
        action={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setDialog({ open: true, category: null })}
          >
            Новая категория
          </Button>
        }
      />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap">
            <Box>
              <Typography variant="h6">Активные</Typography>
              <Typography variant="caption" color="text.secondary">
                Доступны при добавлении трат
              </Typography>
            </Box>
            <FormControlLabel
              control={
                <Switch
                  checked={includeArchived}
                  onChange={(event) => setIncludeArchived(event.target.checked)}
                />
              }
              label="Показать архивные"
            />
          </Stack>

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              <Stack divider={<Divider flexItem />} sx={{ mt: 1 }}>
                {active.map((category) => (
                  <CategoryRow
                    key={category.id}
                    category={category}
                    busy={archivingId === category.id}
                    onEdit={() => setDialog({ open: true, category })}
                    onToggleArchive={() => toggleArchive(category)}
                  />
                ))}
                {active.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                    Активных категорий нет. Создайте новую или восстановите из архива.
                  </Typography>
                ) : null}
              </Stack>

              {includeArchived && archived.length > 0 ? (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                    Архив
                  </Typography>
                  <Stack divider={<Divider flexItem />}>
                    {archived.map((category) => (
                      <CategoryRow
                        key={category.id}
                        category={category}
                        busy={archivingId === category.id}
                        onEdit={() => setDialog({ open: true, category })}
                        onToggleArchive={() => toggleArchive(category)}
                      />
                    ))}
                  </Stack>
                </>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <Alert severity="info" sx={{ borderRadius: 3 }}>
        Категории из архива остаются в истории трат и продолжают учитываться в леджерах. Удаление
        категорий в v1 не предусмотрено — только архивация.
      </Alert>

      <CategoryDialog
        open={dialog.open}
        initial={dialog.category}
        onClose={() => setDialog({ open: false, category: null })}
      />
    </>
  );
};

function CategoryRow({
  category,
  busy,
  onEdit,
  onToggleArchive,
}: {
  category: Category;
  busy: boolean;
  onEdit: () => void;
  onToggleArchive: () => void;
}) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5, opacity: category.archived ? 0.6 : 1 }}>
      <CategoryAvatar category={category} size={42} />
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {category.name}
          </Typography>
          {category.is_system ? <Chip size="small" label="Системная" variant="outlined" /> : null}
          <Chip
            size="small"
            label={category.affects_limit ? 'Влияет на лимит' : 'Обязательная'}
            color={category.affects_limit ? 'primary' : 'default'}
            variant={category.affects_limit ? 'outlined' : 'filled'}
          />
          {category.archived ? <Chip size="small" label="В архиве" color="warning" variant="outlined" /> : null}
        </Stack>
      </Box>
      <IconButton size="small" aria-label="Изменить категорию" onClick={onEdit}>
        <EditIcon fontSize="small" />
      </IconButton>
      <IconButton
        size="small"
        aria-label={category.archived ? 'Восстановить категорию' : 'Архивировать категорию'}
        onClick={onToggleArchive}
        disabled={busy}
      >
        {busy ? (
          <CircularProgress size={18} />
        ) : category.archived ? (
          <UnarchiveOutlinedIcon fontSize="small" />
        ) : (
          <ArchiveOutlinedIcon fontSize="small" />
        )}
      </IconButton>
    </Box>
  );
}
