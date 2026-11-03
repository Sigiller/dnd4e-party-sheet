import type { MemberSummary } from "../../../party/party-data.js";
import { ActorNameLink } from "../ActorNameLink.js";
import { useElementSize } from "../chrome/useElementSize.js";
import { HpSurgeBar } from "./HpSurgeBar.js";
import { MemberIconRow } from "./MemberIconRow.js";
import { type IconItem, maxIconSlots } from "./iconRow.js";
import {
  BottomRow,
  DefenseCircle,
  DefenseLabel,
  DefensePip,
  DefencesRow,
  InfoCol,
  MemberCard as Card,
  MemberSkills,
  MemberSubtitle,
  NameBlock,
  PortraitCol,
  PortraitFrame,
  SkillChip,
  TopRow,
} from "./MemberCard.styles.js";

interface MemberCardProps {
  member: MemberSummary;
}

/** Vision and other senses first, then active effects. */
function iconItems(member: MemberSummary): IconItem[] {
  return [
    ...member.senses.map((sense) => ({ key: `sense:${sense.key}`, name: sense.label, img: sense.img })),
    ...member.effects.map((effect, index) => ({
      key: `effect:${index}`,
      name: effect.name,
      img: effect.img,
      tooltip: effect.tooltip,
    })),
  ];
}

export function MemberCard({ member }: MemberCardProps) {
  const [topRowRef, topRowSize] = useElementSize<HTMLDivElement>();
  const items = iconItems(member);
  const slots = maxIconSlots(topRowSize.width);

  const defences = [
    { key: "ac", label: "AC", value: member.defences.ac },
    { key: "fort", label: "Fort", value: member.defences.fort },
    { key: "ref", label: "Ref", value: member.defences.ref },
    { key: "will", label: "Will", value: member.defences.wil },
  ];

  return (
    <Card data-testid="member-card">
      <PortraitCol>
        <PortraitFrame>
          <img className="portrait profile-img" src={member.img} alt="" />
        </PortraitFrame>
        <HpSurgeBar hp={member.hp} surges={member.surges} />
      </PortraitCol>

      <InfoCol>
        <TopRow ref={topRowRef}>
          <NameBlock>
            <ActorNameLink actorId={member.id} variant="heading">
              {member.name}
            </ActorNameLink>
            {member.subtitle ? <MemberSubtitle>{member.subtitle}</MemberSubtitle> : null}
          </NameBlock>
          {items.length > 0 ? <MemberIconRow items={items} slots={slots} /> : null}
        </TopRow>

        <BottomRow>
          <DefencesRow>
            {defences.map((def) => (
              <DefensePip key={def.key}>
                <DefenseCircle>{def.value}</DefenseCircle>
                <DefenseLabel>{def.label}</DefenseLabel>
              </DefensePip>
            ))}
          </DefencesRow>
          {member.trainedSkills.length > 0 ? (
            <MemberSkills className="skill-list">
              {member.trainedSkills.map((sk) => (
                <SkillChip key={sk.key} className={`skill--block ${sk.key}`}>
                  {sk.label} {sk.total >= 0 ? `+${sk.total}` : sk.total}
                </SkillChip>
              ))}
            </MemberSkills>
          ) : null}
        </BottomRow>
      </InfoCol>
    </Card>
  );
}
