import Box from '@mui/material/Box';
import { alpha } from '@mui/material/styles';

interface CategoryAvatarProps {
  category: { name: string; color: string; icon: string };
  size?: number;
}

export const CategoryAvatar = ({ category, size = 40 }: CategoryAvatarProps) => (
  <Box
    aria-hidden
    title={category.name}
    sx={{
      width: size,
      height: size,
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      bgcolor: alpha(category.color, 0.14),
      border: `1px solid ${alpha(category.color, 0.24)}`,
      fontSize: size * 0.46,
      lineHeight: 1,
    }}
  >
    {category.icon || '🏷️'}
  </Box>
);
