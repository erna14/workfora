import { Drawer, type DrawerProps } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'

export function AppDrawer(props: DrawerProps) {
  const isMobile = useMediaQuery('(max-width: 48em)', false)

  return (
    <Drawer
      size={440}
      {...props}
      offset={isMobile ? 0 : (props.offset ?? 8)}
      radius={isMobile ? 0 : (props.radius ?? 'md')}
      position="right"
    />
  )
}
