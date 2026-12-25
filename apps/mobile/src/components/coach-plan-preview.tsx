import type { CoachReply } from '@oevbody/core/coach/coach';
import { formatTarget, weekdayName } from '@oevbody/core/training/plan';
import { Card, Row, Rows, Text } from 'oev-design-system/native';
import { View } from 'react-native';


/** The coach's proposed week, one card per training day. */
export function CoachPlanPreview({ reply }: { reply: CoachReply }) {
  return (
    <>
      {reply.days.map((d) => (
        <Card key={d.weekday}>
          <View>
            <Text variant="caption" color="textMuted">
              {weekdayName(d.weekday)}
            </Text>
            <Text variant="heading">{d.title}</Text>
          </View>
          <Rows>
            {d.exercises.map((e, i) => (
              <Row key={i} title={e.name}>
                <Text variant="caption" color="textMuted">
                  {formatTarget(e)}
                </Text>
              </Row>
            ))}
          </Rows>
        </Card>
      ))}
    </>
  );
}
