/* 전후 비교 화면의 숫자. 지금은 "예시"예요.
   실제로 측정한 뒤 이 파일의 숫자만 바꾸면 화면에 그대로 반영돼요. measured 를 true 로 바꾸면 "예시" 표시가 사라져요. */
export const IMPACT = {
  measured: false,
  unit: '시간',
  label: '영상 1편 제작에 드는 시간',
  /** 단계별 편당 소요 시간 (도입 전 → 도입 후) */
  steps: [
    { no: '03', name: '기획', before: 4.0, after: 1.5, how: '환자 질문 분류와 대본 초안을 AI가, 주제·연출과 의학 확인은 사람' },
    { no: '04', name: '촬영', before: 1.5, after: 1.0, how: '큐시트 정리를 AI가 대신, 현장 디렉팅은 그대로 사람' },
    { no: '05', name: '편집', before: 3.0, after: 1.0, how: '자막·러프 컷·표지 시안을 AI가 준비, 마감은 사람' },
    { no: '06', name: '게시', before: 1.0, after: 0.3, how: '캡션 초안과 금지 표현 스크리닝을 AI가, 판정과 승인은 사람' },
    { no: '07', name: '리포트', before: 0.5, after: 0.2, how: '성과 데이터 정리를 AI가, 원인 해석은 사람' },
  ],
};
