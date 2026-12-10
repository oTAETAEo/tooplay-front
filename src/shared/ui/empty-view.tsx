import { AppText } from './app-text';
import { StateButton } from './state-button';
import { StateLayout } from './state-layout';

type EmptyViewProps = {
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void };
};

/** 목록이 비었을 때. 문구는 화면이 t()로 넘긴다. */
export function EmptyView({ title, description, action }: EmptyViewProps) {
  return (
    <StateLayout>
      <AppText variant="m" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      {description && (
        <AppText variant="s" tone="secondary" style={{ textAlign: 'center' }}>
          {description}
        </AppText>
      )}
      {action && <StateButton label={action.label} onPress={action.onPress} />}
    </StateLayout>
  );
}
