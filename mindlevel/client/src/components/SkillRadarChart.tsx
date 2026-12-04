import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { SkillMetric } from '../types';

interface SkillRadarChartProps {
  skills: SkillMetric[];
  height?: number;
}

export function SkillRadarChart({ skills, height = 310 }: SkillRadarChartProps) {
  const data = skills.map((s) => ({
    subject: s.skill.replace('Recognition', 'Recog.').replace('Thinking', 'Think.'),
    fullName: s.skill,
    score: s.assessed ? s.score : 0,
    assessed: s.assessed,
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
          <PolarGrid stroke="#CBD5E1" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: '#1E293B', fontSize: 11, fontWeight: 600 }}
          />
          <PolarRadiusAxis
            angle={30}
            domain={[0, 100]}
            tick={{ fill: '#64748B', fontSize: 10 }}
          />
          <Radar
            name="Cognitive Skill Score"
            dataKey="score"
            stroke="#0F766E"
            strokeWidth={2.5}
            fill="#0F766E"
            fillOpacity={0.22}
          />
          <Tooltip
            formatter={(val: any, _name: any, props: any) =>
              props.payload.assessed ? [`${val}/100`, props.payload.fullName] : ['Not Yet Assessed', props.payload.fullName]
            }
            contentStyle={{
              borderRadius: '10px',
              border: '1px solid #E2E8F0',
              fontSize: '12px',
              backgroundColor: '#FFFFFF',
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
