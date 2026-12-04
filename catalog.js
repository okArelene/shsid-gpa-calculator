(function initSHSIDCatalog(global) {
  "use strict";

  const CATALOG_META = {
    id: "shsid-class-of-2027-credits",
    title: "SHSID GPA rules",
    version: "Class of 2027 credit reference",
    note: "Non-IB credits follow the official Class of 2027 reference. Grade 9 Limit 1, CAS, PE, and public electives are excluded because they do not count toward GPA."
  };

  const DEFAULT_SCORES = [
    score("<60", "F", 0),
    score("60–67", "C/C-", 2.6),
    score("68–72", "C+", 3.0),
    score("73–77", "B-", 3.3),
    score("78–82", "B", 3.6),
    score("83–87", "B+", 3.9),
    score("88–92", "A-", 4.2),
    score("93+", "A/A+", 4.5)
  ];

  const IB_SCORES = [
    score("1", "F", 0),
    score("2", "F", 0),
    score("3", "F", 0),
    score("4", "C/C-", 2.6),
    score("5", "B-", 3.3),
    score("6", "B+", 3.9),
    score("7", "A/A+", 4.5)
  ];

  const IB_OTHER_SCORES = [
    score("F", "F", 0),
    score("D", "D", 0),
    score("C", "C", 2.5),
    score("B", "B", 4.0),
    score("A", "A", 4.5)
  ];

  const TOK_EE_MATRIX = [
    [0.0, 0.0, 0.0, 0.0, 0.0],
    [0.0, 0.0, 0.0, 2.5, 4.0],
    [0.0, 0.0, 2.5, 2.5, 4.0],
    [0.0, 2.5, 2.5, 4.0, 4.5],
    [0.0, 4.0, 4.0, 4.5, 4.5]
  ];

  const US_UNWEIGHTED_GRADE_POINTS = {
    "A+": 4,
    A: 4,
    "A/A+": 4,
    "A-": 3.7,
    "B+": 3.4,
    B: 3,
    "B-": 2.7,
    "C+": 2.4,
    C: 2,
    "C/C-": 2,
    "C-": 1.7,
    "D+": 1.4,
    D: 1,
    "D-": 0.7,
    F: 0
  };

  const UC_GRADE_POINTS = {
    A: 4,
    B: 3,
    C: 2,
    D: 1,
    F: 0
  };

  function score(percentageName, letterName, baseGPA) {
    return { percentageName, letterName, baseGPA };
  }

  function label(compact, regular = compact, options = {}) {
    return {
      compact,
      regular,
      ...(typeof options.ucEligible === "boolean" ? { ucEligible: options.ucEligible } : {}),
      ...(Number.isFinite(options.credit) ? { credit: options.credit } : {})
    };
  }

  function level(name, weight, offset, options = {}) {
    return {
      name,
      weight,
      offset,
      ucHonors: Boolean(options.ucHonors),
      rigor: options.rigor ?? "school"
    };
  }

  function subject(nameValue, levels, scores, alternateNames = null, options = {}) {
    const name = typeof nameValue === "string" ? label(nameValue) : nameValue;
    return {
      name,
      alternateNames,
      levels,
      scores,
      ucEligible: options.ucEligible ?? !["ToK", "EE"].includes(name.regular)
    };
  }

  function defaultIbOther(name) {
    return subject(
      name,
      [level("IB", 0.5, 0, { ucHonors: true, rigor: "ib" })],
      IB_OTHER_SCORES,
      null,
      { ucEligible: false }
    );
  }

  function defaultIb(name, alternateNames = null) {
    return subject(name, [level("IB", 1.0, 0, { ucHonors: true, rigor: "ib" })], IB_SCORES, alternateNames);
  }

  function defaultEnglish(weight, hasAP) {
    const levels = [
      level("S", weight, -0.5),
      level("S+", weight, -0.4),
      level("H", weight, -0.2),
      level("H+", weight, -0.1)
    ];
    if (hasAP) levels.push(level("AP", weight, 0, { ucHonors: true, rigor: "ap" }));
    return subject("English", levels, DEFAULT_SCORES);
  }

  function defaultChinese(weight, middleLevelName, isMiddleSchoolChinese, hasAP = false) {
    const offsetOffset = isMiddleSchoolChinese ? 0.1 : 0;
    const levels = [
      level("I–II", weight, -0.5 + offsetOffset),
      level("III–IV", weight, -0.4 + offsetOffset),
      level(middleLevelName, weight, -0.3 + offsetOffset),
      level("IX", weight, -0.2 + offsetOffset)
    ];
    if (hasAP) levels.push(level("AP", weight, -0.3 + offsetOffset, { ucHonors: true, rigor: "ap" }));
    return subject("Chinese", levels, DEFAULT_SCORES);
  }

  function defaultOther(nameValue, weight, options) {
    const levels = [level("S", weight, -0.5)];
    if (options.hasSP) levels.push(level("S+", weight, -0.35));
    if (options.hasH) levels.push(level("H", weight, -0.2));
    if (options.hasAL) {
      levels.push(level("A-L", options.alCustomWeight ?? weight, 0, { rigor: "a-level" }));
    }
    if (options.hasAP) {
      levels.push(level("AP", options.apCustomWeight ?? weight, 0, { ucHonors: true, rigor: "ap" }));
    }
    return subject(nameValue, levels, DEFAULT_SCORES, options.alternateNames ?? null, {
      ucEligible: options.ucEligible
    });
  }

  function maxGroup(subjects) {
    return { kind: "max", subjects };
  }

  function doubleGroup(baseGPAMatrix, subjects) {
    return { kind: "double", baseGPAMatrix, subjects };
  }

  function normalizeGroup(group) {
    return group.kind ? group : { kind: "subject", subjects: [group] };
  }

  function preset(id, name, config) {
    const subjectGroups = config.subjectComputeGroups.map(normalizeGroup);
    const subjects = subjectGroups.flatMap((group) => group.subjects);
    return {
      id,
      name,
      grade: config.grade,
      track: config.track ?? "school",
      subtitle: config.subtitle ?? `${subjects.length} courses`,
      subjectGroups,
      subjects
    };
  }

  function buildPresets() {
    const g10ElectivesChoiceMod1 = [label("Biology"), label("Chemistry"), label("Physics")];
    const g10ElectivesChoiceMod2 = [
      label("Economics"),
      label("Geography"),
      label("ITCS", "Computer Science"),
      label("Music", "Music Appreciation"),
      label("VA", "Visual Arts"),
      label("Drama")
    ];

    const g11Math = defaultOther("Math", 6, { hasSP: false, hasH: true, hasAL: true, hasAP: true });
    const g11English = defaultEnglish(6, true);
    const g11Module1Options = [label("Biology"), label("Chemistry"), label("Physics")];
    const g11Module2Options = [
      label("A-L Adv Math", "A-Level Advanced Math", { credit: 4.5 }),
      label("A-L Economics", "A-Level Economics", { credit: 4.5 }),
      label("Geography", "Geography", { credit: 4.5 }),
      label("ITCS", "Computer Science", { credit: 4.5 }),
      label("Economics", "Economics", { credit: 4.5 }),
      label("History", "History", { credit: 4.5 }),
      label("Psychology"),
      label("Music", "Music", { credit: 4.5 }),
      label("VA", "Visual Arts", { credit: 4.5 })
    ];
    const g11Module3Options = [
      label("Computer", "Computer Skills", { credit: 3, ucEligible: false }),
      label("Business", "Business Management", { credit: 3 }),
      label("Language", "World Language", { credit: 3 })
    ];
    const g11Module4Options = [
      label("Env. Sci", "Environmental Science", { credit: 6 })
    ];
    const g11Module34Options = g11Module3Options.concat(g11Module4Options);
    const g11M1 = defaultOther("Module 1", 6, {
      alternateNames: g11Module1Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });
    const g11M2 = defaultOther("Module 2", 4.5, {
      alternateNames: g11Module2Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });
    const g11Chinese = defaultChinese(3, "V–VII/VIII", false);
    const g11M34 = defaultOther("Module 3/4", 3, {
      alternateNames: g11Module34Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });
    const g11M3 = defaultOther("Module 3", 3, {
      alternateNames: g11Module3Options,
      hasSP: true,
      hasH: true,
      hasAL: false,
      hasAP: false
    });
    const g11M4 = defaultOther("Module 4", 6, {
      alternateNames: g11Module4Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });

    const g12Math = defaultOther("Math", 6, { hasSP: false, hasH: true, hasAL: true, hasAP: true });
    const g12English = defaultEnglish(6, true);
    const g12Module1Options = [
      label("Biology"),
      label("Chemistry"),
      label("Physics"),
      label("Env. Sci", "Environmental Science")
    ];
    const g12Module2Options = [
      label("A-L Adv Math", "A-Level Advanced Math", { credit: 4.5 }),
      label("A-L Economics", "A-Level Economics", { credit: 4.5 }),
      label("Economics", "Economics", { credit: 4.5 }),
      label("History", "History", { credit: 4.5 }),
      label("Business", "Business Management", { credit: 4.5 }),
      label("Social Foundations", "Social Foundations 25", { credit: 3 }),
      label("Psychology", "Psychology", { credit: 4.5 }),
      label("Philosophy", "Philosophy 23", { credit: 3 })
    ];
    const g12Module3Options = [
      label("Writing", "Creative Writing", { credit: 3 }),
      label("Law", "Law Foundations 21", { credit: 3 }),
      label("Env. Eng.", "Environmental Engineering", { credit: 3 }),
      label("Language", "World Language", { credit: 3 })
    ];
    const g12Module4Options = [
      label("Art", "High School Art", { credit: 3 })
    ];
    const g12Module34Options = g12Module3Options.concat(g12Module4Options);
    const g12M1 = defaultOther("Module 1", 6, {
      alternateNames: g12Module1Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });
    const g12M2 = defaultOther("Module 2", 4.5, {
      alternateNames: g12Module2Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });
    const g12Chinese = defaultChinese(3, "V–VII/VIII", false);
    const g12M34 = defaultOther("Module 3/4", 3, {
      alternateNames: g12Module34Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });
    const g12M3 = defaultOther("Module 3", 3, {
      alternateNames: g12Module3Options,
      hasSP: true,
      hasH: true,
      hasAL: false,
      hasAP: false
    });
    const g12M4 = defaultOther("Module 4", 3, {
      alternateNames: g12Module4Options,
      hasSP: true,
      hasH: true,
      hasAL: true,
      hasAP: true
    });

    const ibElectives = [
      label("Biology"),
      label("Chemistry"),
      label("Economics"),
      label("ESS"),
      label("History"),
      label("ITCS", "Computer Science"),
      label("Music"),
      label("Physics"),
      label("Psych", "Psychology"),
      label("VA", "Visual Arts")
    ];

    const apScheduleTwoSciences = [g11Math, g11English, g11M1, g11M1, g11M2, g11Chinese];
    const apScheduleOneScienceCombined = [g11Math, g11English, g11M1, g11M2, g11M34, g11Chinese];
    const apScheduleOneScienceTwoElectives = [
      g11Math,
      g11English,
      g11M1,
      g11M2,
      maxGroup([g11M3, g11M4]),
      g11Chinese
    ];
    const g12ScheduleTwoSciences = [g12Math, g12English, g12M1, g12M1, g12M2, g12Chinese];
    const g12ScheduleOneScienceCombined = [g12Math, g12English, g12M1, g12M2, g12M34, g12Chinese];
    const g12ScheduleOneScienceTwoElectives = [
      g12Math,
      g12English,
      g12M1,
      g12M2,
      maxGroup([g12M3, g12M4]),
      g12Chinese
    ];

    return [
      preset("stockshsidgrade6", "Grade 6", {
        grade: 6,
        subjectComputeGroups: [
          defaultEnglish(6.5, false),
          defaultOther("Math", 6.5, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultChinese(5, "S", true),
          defaultOther("Science", 2.5, { hasSP: true, hasH: false, hasAL: false, hasAP: false }),
          defaultOther("History", 2.5, { hasSP: true, hasH: false, hasAL: false, hasAP: false })
        ]
      }),
      preset("stockshsidgrade7", "Grade 7", {
        grade: 7,
        subjectComputeGroups: [
          defaultEnglish(6, false),
          defaultOther("Math", 6, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultOther("History", 5, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultChinese(5, "S", true),
          defaultOther("Science", 3, { hasSP: true, hasH: false, hasAL: false, hasAP: false })
        ]
      }),
      preset("stockshsidgrade8", "Grade 8", {
        grade: 8,
        subjectComputeGroups: [
          defaultEnglish(6, false),
          defaultOther("Math", 6, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultOther("Geography", 5, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultChinese(5, "S/5–7", true),
          defaultOther("Biology", 3, { hasSP: false, hasH: true, hasAL: false, hasAP: false }),
          defaultOther("Physics", 2.5, { hasSP: false, hasH: true, hasAL: false, hasAP: false })
        ]
      }),
      preset("stockshsidgrade9", "Grade 9", {
        grade: 9,
        subjectComputeGroups: [
          defaultEnglish(6, false),
          defaultOther("Math", 6, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultOther("History", 4, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultOther("Chemistry", 4, { hasSP: true, hasH: true, hasAL: false, hasAP: false }),
          defaultChinese(3, "V–VII/VIII", false),
          defaultOther("Limit 2", 4, {
            alternateNames: [label("Biology"), label("Geography"), label("ITCS", "Computer Science")],
            hasSP: false,
            hasH: true,
            hasAL: false,
            hasAP: false
          }),
          defaultOther("Physics", 4, { hasSP: true, hasH: true, hasAL: false, hasAP: false })
        ]
      }),
      preset("stockshsidgrade10", "Grade 10", {
        grade: 10,
        subjectComputeGroups: [
          defaultEnglish(6, true),
          defaultChinese(3, "V–VII/VIII", false, true),
          defaultOther("Math", 6, { hasSP: true, hasH: true, hasAL: false, hasAP: true }),
          defaultOther("History", 4, { hasSP: true, hasH: true, hasAL: false, hasAP: true, apCustomWeight: 5 }),
          defaultOther("Science 1", 4, { alternateNames: g10ElectivesChoiceMod1, hasSP: false, hasH: true, hasAL: false, hasAP: false }),
          defaultOther("Science 2", 4, { alternateNames: g10ElectivesChoiceMod1, hasSP: false, hasH: true, hasAL: false, hasAP: false }),
          defaultOther("Elective", 4, { alternateNames: g10ElectivesChoiceMod2, hasSP: false, hasH: true, hasAL: false, hasAP: true, apCustomWeight: 4 })
        ]
      }),
      preset("stockshsidgrade11-2m2-1m3", "Grade 11", {
        grade: 11,
        track: "ap-a-level",
        subtitle: "AP/A-Level · 2× M1 + 1× M2",
        subjectComputeGroups: apScheduleTwoSciences
      }),
      preset("stockshsidgrade11-1m2-1m3-1m45", "Grade 11", {
        grade: 11,
        track: "ap-a-level",
        subtitle: "AP/A-Level · 1× M1 + M2 + M3/4",
        subjectComputeGroups: apScheduleOneScienceCombined
      }),
      preset("stockshsidgrade11-1m2-1m3-1m4-1m5", "Grade 11", {
        grade: 11,
        track: "ap-a-level",
        subtitle: "AP/A-Level · 1× M1 + M2 + M3 + M4",
        subjectComputeGroups: apScheduleOneScienceTwoElectives
      }),
      preset("stockshsidgrade11-ib", "Grade 11", {
        grade: 11,
        track: "ib",
        subtitle: "IB · without EE",
        subjectComputeGroups: [
          defaultIb("Math"),
          defaultIb("English"),
          defaultIb("Chinese"),
          defaultIb("Elective 1", ibElectives),
          defaultIb("Elective 2", ibElectives),
          defaultIb("Elective 3", ibElectives),
          defaultIbOther("ToK")
        ]
      }),
      preset("stockshsidgrade11-ibee", "Grade 11", {
        grade: 11,
        track: "ib",
        subtitle: "IB · with EE",
        subjectComputeGroups: [
          defaultIb("Math"),
          defaultIb("English"),
          defaultIb("Chinese"),
          defaultIb("Elective 1", ibElectives),
          defaultIb("Elective 2", ibElectives),
          defaultIb("Elective 3", ibElectives),
          doubleGroup(TOK_EE_MATRIX, [defaultIbOther("ToK"), defaultIbOther("EE")])
        ]
      }),
      preset("stockshsidgrade12-2m2-1m3", "Grade 12", {
        grade: 12,
        track: "ap-a-level",
        subtitle: "AP/A-Level · 2× M1 + 1× M2",
        subjectComputeGroups: g12ScheduleTwoSciences
      }),
      preset("stockshsidgrade12-1m2-1m3-1m45", "Grade 12", {
        grade: 12,
        track: "ap-a-level",
        subtitle: "AP/A-Level · 1× M1 + M2 + M3/4",
        subjectComputeGroups: g12ScheduleOneScienceCombined
      }),
      preset("stockshsidgrade12-1m2-1m3-1m4-1m5", "Grade 12", {
        grade: 12,
        track: "ap-a-level",
        subtitle: "AP/A-Level · 1× M1 + M2 + M3 + M4",
        subjectComputeGroups: g12ScheduleOneScienceTwoElectives
      }),
      preset("stockshsidgrade12-ibee", "Grade 12", {
        grade: 12,
        track: "ib",
        subtitle: "IB",
        subjectComputeGroups: [
          defaultIb("Math"),
          defaultIb("English"),
          defaultIb("Chinese"),
          defaultIb("Elective 1", ibElectives),
          defaultIb("Elective 2", ibElectives),
          defaultIb("Elective 3", ibElectives),
          doubleGroup(TOK_EE_MATRIX, [defaultIbOther("ToK"), defaultIbOther("EE")])
        ]
      })
    ];
  }

  const presets = buildPresets();

  function ucSubjectStates(currentSubject) {
    const choiceIndexes = currentSubject.alternateNames
      ? currentSubject.alternateNames.map((_, index) => index)
      : [-1];
    const states = new Map();

    choiceIndexes.forEach((choiceIndex) => {
      const eligible = isSubjectUCEligible(currentSubject, choiceIndex);
      currentSubject.levels.forEach((currentLevel) => {
        const honors = eligible && Boolean(currentLevel.ucHonors);
        const key = `${Number(eligible)}:${Number(honors)}`;
        states.set(key, { eligible, honors });
      });
    });

    return [...states.values()];
  }

  function deriveUCYearOutcomes(currentPreset) {
    let outcomes = [{ aGCourses: 0, honorsCourses: 0 }];

    currentPreset.subjects.forEach((currentSubject) => {
      const nextOutcomes = new Map();
      outcomes.forEach((outcome) => {
        ucSubjectStates(currentSubject).forEach((subjectState) => {
          const candidate = {
            aGCourses: outcome.aGCourses + Number(subjectState.eligible),
            honorsCourses: outcome.honorsCourses + Number(subjectState.honors)
          };
          nextOutcomes.set(`${candidate.aGCourses}:${candidate.honorsCourses}`, candidate);
        });
      });
      outcomes = [...nextOutcomes.values()];
    });

    return outcomes;
  }

  function deriveUCCappedSchoolMaximum(currentPresets) {
    const topGradePoints = Math.max(...Object.values(US_UNWEIGHTED_GRADE_POINTS));
    const grade10Presets = currentPresets.filter((currentPreset) => currentPreset.grade === 10);
    const grade11Presets = currentPresets.filter((currentPreset) => currentPreset.grade === 11);
    let maximum = {
      gpa: topGradePoints,
      aGSemesters: 0,
      honorsPoints: 0,
      grade10PresetId: null,
      grade11PresetId: null
    };

    grade10Presets.forEach((grade10Preset) => {
      deriveUCYearOutcomes(grade10Preset).forEach((grade10Outcome) => {
        grade11Presets.forEach((grade11Preset) => {
          deriveUCYearOutcomes(grade11Preset).forEach((grade11Outcome) => {
            const aGSemesters = 2 * (grade10Outcome.aGCourses + grade11Outcome.aGCourses);
            if (aGSemesters === 0) return;

            const grade10HonorsPoints = Math.min(4, grade10Outcome.honorsCourses * 2);
            const honorsPoints = Math.min(8, grade10HonorsPoints + grade11Outcome.honorsCourses * 2);
            const gpa = (topGradePoints * aGSemesters + honorsPoints) / aGSemesters;

            if (gpa > maximum.gpa) {
              maximum = {
                gpa,
                aGSemesters,
                honorsPoints,
                grade10PresetId: grade10Preset.id,
                grade11PresetId: grade11Preset.id
              };
            }
          });
        });
      });
    });

    return Object.freeze(maximum);
  }

  function bestScoreIndex(currentSubject) {
    return currentSubject.scores.reduce((bestIndex, currentScore, scoreIndex) => (
      currentScore.baseGPA > currentSubject.scores[bestIndex].baseGPA ? scoreIndex : bestIndex
    ), 0);
  }

  function maximumInputsForPreset(currentPreset) {
    const inputs = currentPreset.subjects.map((currentSubject) => ({
      levelIndex: 0,
      scoreIndex: bestScoreIndex(currentSubject),
      choiceIndex: currentSubject.alternateNames ? 0 : -1
    }));
    let subjectIndex = 0;

    currentPreset.subjectGroups.forEach((group) => {
      if (group.kind === "double") {
        let bestPair = { first: 0, second: 0, value: -Infinity };
        group.baseGPAMatrix.forEach((row, first) => {
          row.forEach((value, second) => {
            if (value > bestPair.value) bestPair = { first, second, value };
          });
        });
        inputs[subjectIndex].scoreIndex = bestPair.first;
        inputs[subjectIndex + 1].scoreIndex = bestPair.second;
      }
      subjectIndex += group.subjects.length;
    });

    return inputs;
  }

  function maximumChoiceIndexes(currentSubject, currentLevel) {
    if (!currentSubject.alternateNames) return [-1];
    const uniqueCredits = new Set();
    return currentSubject.alternateNames.flatMap((_, choiceIndex) => {
      const credit = selectedCredit(currentSubject, {
        levelIndex: currentSubject.levels.indexOf(currentLevel),
        choiceIndex
      });
      if (uniqueCredits.has(credit)) return [];
      uniqueCredits.add(credit);
      return [choiceIndex];
    });
  }

  function derivePresetWeightedMaximum(currentPreset) {
    const inputs = maximumInputsForPreset(currentPreset);
    let maximum = null;

    function visitLevelCombination(subjectIndex) {
      if (subjectIndex === currentPreset.subjects.length) {
        const totals = computePresetTotals(currentPreset, inputs);
        if (!maximum || totals.gpa > maximum.gpa) {
          maximum = {
            gpa: totals.gpa,
            weightedPoints: totals.weightedPoints,
            credits: totals.totalWeight
          };
        }
        return;
      }

      const currentSubject = currentPreset.subjects[subjectIndex];
      currentSubject.levels.forEach((currentLevel, levelIndex) => {
        inputs[subjectIndex].levelIndex = levelIndex;
        maximumChoiceIndexes(currentSubject, currentLevel).forEach((choiceIndex) => {
          inputs[subjectIndex].choiceIndex = choiceIndex;
          visitLevelCombination(subjectIndex + 1);
        });
      });
    }

    visitLevelCombination(0);
    return Object.freeze(maximum);
  }

  function derivePresetWeightedMaxima(currentPresets) {
    return Object.freeze(Object.fromEntries(currentPresets.map((currentPreset) => [
      currentPreset.id,
      derivePresetWeightedMaximum(currentPreset)
    ])));
  }

  function deriveSHSIDWeightedSchoolMaximum(currentPresets, presetMaxima) {
    const gradePresetIds = [9, 10, 11, 12].map((grade) => {
      const gradePresets = currentPresets.filter((currentPreset) => currentPreset.grade === grade);
      return gradePresets.reduce((bestPreset, currentPreset) => (
        presetMaxima[currentPreset.id].gpa > presetMaxima[bestPreset.id].gpa
          ? currentPreset
          : bestPreset
      )).id;
    });
    const gpa = gradePresetIds.reduce((sum, presetId) => sum + presetMaxima[presetId].gpa, 0)
      / gradePresetIds.length;

    return Object.freeze({
      gpa,
      semesters: gradePresetIds.length * 2,
      gradePresetIds: Object.freeze(gradePresetIds)
    });
  }

  function deriveGPAScaleMaxima(shsidWeightedMaximum, ucCappedMaximum) {
    const unweighted = Math.max(...Object.values(US_UNWEIGHTED_GRADE_POINTS));
    return Object.freeze({
      shsidWeighted: shsidWeightedMaximum.gpa,
      unweighted,
      ucCapped: ucCappedMaximum.gpa
    });
  }

  const SHSID_WEIGHTED_PRESET_MAXIMA = derivePresetWeightedMaxima(presets);
  const SHSID_WEIGHTED_SCHOOL_MAXIMUM = deriveSHSIDWeightedSchoolMaximum(
    presets,
    SHSID_WEIGHTED_PRESET_MAXIMA
  );
  const UC_CAPPED_SCHOOL_MAXIMUM = deriveUCCappedSchoolMaximum(presets);
  const GPA_SCALE_MAXIMA = deriveGPAScaleMaxima(
    SHSID_WEIGHTED_SCHOOL_MAXIMUM,
    UC_CAPPED_SCHOOL_MAXIMUM
  );

  function selectedLevel(subjectInput, selected = {}) {
    const levelIndex = Number.isInteger(selected.levelIndex) ? selected.levelIndex : 0;
    return subjectInput.levels[levelIndex] ?? subjectInput.levels[0];
  }

  function selectedCredit(subjectInput, selected = {}) {
    const levelValue = selectedLevel(subjectInput, selected);
    const choiceIndex = Number.isInteger(selected.choiceIndex) ? selected.choiceIndex : -1;
    const chosenName = choiceIndex >= 0 ? subjectInput.alternateNames?.[choiceIndex] : null;
    return Number.isFinite(chosenName?.credit) ? chosenName.credit : levelValue?.weight ?? 0;
  }

  function selectedScore(subjectInput, selected = {}) {
    return Number.isInteger(selected.scoreIndex) ? subjectInput.scores[selected.scoreIndex] ?? null : null;
  }

  function computeSubjectGPA(subjectInput, selected = {}) {
    const levelValue = selectedLevel(subjectInput, selected);
    const scorePair = selectedScore(subjectInput, selected);
    const weight = selectedCredit(subjectInput, selected);

    if (!scorePair) {
      return { value: null, weight, weightedValue: 0, selected: false };
    }

    const value = Math.max(scorePair.baseGPA + (levelValue?.offset ?? 0), 0);
    return { value, weight, weightedValue: value * weight, selected: true };
  }

  function computeGroupGPA(group, inputSlice) {
    if (group.kind === "double") {
      const firstScore = selectedScore(group.subjects[0], inputSlice[0]);
      const secondScore = selectedScore(group.subjects[1], inputSlice[1]);
      const weight = group.subjects[0].levels[0].weight;
      if (!firstScore || !secondScore) {
        return { value: null, weight, weightedValue: 0, selected: false };
      }
      const value = group.baseGPAMatrix[inputSlice[0].scoreIndex][inputSlice[1].scoreIndex];
      return { value, weight, weightedValue: value * weight, selected: true };
    }

    if (group.kind === "max") {
      const candidates = group.subjects
        .map((currentSubject, index) => computeSubjectGPA(currentSubject, inputSlice[index]))
        .filter((result) => result.selected);
      if (candidates.length === 0) {
        const weight = selectedCredit(group.subjects[0], inputSlice[0]);
        return { value: null, weight, weightedValue: 0, selected: false };
      }
      return candidates.reduce((best, current) => current.weightedValue > best.weightedValue ? current : best);
    }

    return computeSubjectGPA(group.subjects[0], inputSlice[0]);
  }

  function computePresetTotals(currentPreset, inputs) {
    let inputIndex = 0;
    let weightedPoints = 0;
    let totalWeight = 0;
    let completedGroups = 0;

    currentPreset.subjectGroups.forEach((group) => {
      const subjectCount = group.subjects.length;
      const inputSlice = inputs.slice(inputIndex, inputIndex + subjectCount);
      const result = computeGroupGPA(group, inputSlice);
      if (result.selected) {
        weightedPoints += result.weightedValue;
        totalWeight += result.weight;
        completedGroups += 1;
      }
      inputIndex += subjectCount;
    });

    return {
      weightedPoints,
      totalWeight,
      completedGroups,
      totalGroups: currentPreset.subjectGroups.length,
      gpa: totalWeight > 0 ? weightedPoints / totalWeight : null
    };
  }

  function computePresetGPA(currentPreset, inputs) {
    return computePresetTotals(currentPreset, inputs).gpa ?? 0;
  }

  function getUnweightedGradePoint(scorePair) {
    const letterName = scorePair?.letterName?.trim().toUpperCase();
    return US_UNWEIGHTED_GRADE_POINTS[letterName] ?? 0;
  }

  function getUCGradePoint(scorePair) {
    const letterBucket = scorePair?.letterName?.trim().charAt(0).toUpperCase();
    return UC_GRADE_POINTS[letterBucket] ?? 0;
  }

  function computeSubjectUnweightedGPA(subjectInput, selected) {
    return getUnweightedGradePoint(selectedScore(subjectInput, selected));
  }

  function computeUnweightedTotals(currentPreset, inputs) {
    let points = 0;
    let courseCount = 0;

    currentPreset.subjects.forEach((currentSubject, subjectIndex) => {
      const scorePair = selectedScore(currentSubject, inputs[subjectIndex]);
      if (!scorePair) return;
      points += getUnweightedGradePoint(scorePair);
      courseCount += 1;
    });

    return {
      points,
      courseCount,
      gpa: courseCount > 0 ? points / courseCount : null
    };
  }

  function computeUnweightedGPA(currentPreset, inputs) {
    return computeUnweightedTotals(currentPreset, inputs).gpa ?? 0;
  }

  function computeCumulativeTotals(entries) {
    let weightedPoints = 0;
    let totalWeight = 0;
    let unweightedPoints = 0;
    let courseCount = 0;
    let selectedCourses = 0;
    let totalCourses = 0;
    const semesterResults = [];

    entries.forEach((entry) => {
      const { preset: currentPreset, inputs } = entry;
      const weighted = computePresetTotals(currentPreset, inputs);
      const unweighted = computeUnweightedTotals(currentPreset, inputs);
      weightedPoints += weighted.weightedPoints;
      totalWeight += weighted.totalWeight;
      unweightedPoints += unweighted.points;
      courseCount += unweighted.courseCount;
      selectedCourses += unweighted.courseCount;
      totalCourses += currentPreset.subjects.length;

      if (unweighted.courseCount > 0) {
        semesterResults.push({
          grade: entry.grade,
          semester: entry.semester,
          label: entry.label,
          weightedGPA: weighted.gpa,
          unweightedGPA: unweighted.gpa,
          selectedCourses: unweighted.courseCount,
          totalCourses: currentPreset.subjects.length
        });
      }
    });

    const weightedSemesters = semesterResults.filter((semester) => semester.weightedGPA !== null);
    const unweightedSemesters = semesterResults.filter((semester) => semester.unweightedGPA !== null);

    return {
      weightedPoints,
      totalWeight,
      weightedGPA: weightedSemesters.length > 0
        ? weightedSemesters.reduce((sum, semester) => sum + semester.weightedGPA, 0) / weightedSemesters.length
        : null,
      unweightedPoints,
      courseCount,
      unweightedGPA: unweightedSemesters.length > 0
        ? unweightedSemesters.reduce((sum, semester) => sum + semester.unweightedGPA, 0) / unweightedSemesters.length
        : null,
      selectedCourses,
      totalCourses,
      semesterCount: semesterResults.length,
      semesterResults
    };
  }

  function isSubjectUCEligible(currentSubject, choiceIndex = -1) {
    if (currentSubject.alternateNames) {
      if (!Number.isInteger(choiceIndex) || choiceIndex < 0) return false;
      const chosenName = currentSubject.alternateNames[choiceIndex];
      if (!chosenName) return false;
      if (typeof chosenName.ucEligible === "boolean") return chosenName.ucEligible;
    }
    return Boolean(currentSubject.ucEligible);
  }

  function computeUCGPA(entries) {
    let basePoints = 0;
    let semesterCount = 0;
    let grade10HonorsSemesters = 0;
    let grade11HonorsSemesters = 0;

    entries.forEach(({ grade, preset: currentPreset, inputs, nameChoices = [] }) => {
      if (grade !== 10 && grade !== 11) return;

      currentPreset.subjects.forEach((currentSubject, subjectIndex) => {
        const scorePair = selectedScore(currentSubject, inputs[subjectIndex]);
        if (!scorePair || !isSubjectUCEligible(currentSubject, nameChoices[subjectIndex])) return;

        const gradePoints = getUCGradePoint(scorePair);
        const levelValue = selectedLevel(currentSubject, inputs[subjectIndex]);
        basePoints += gradePoints;
        semesterCount += 1;

        if (levelValue?.ucHonors && gradePoints >= 2) {
          if (grade === 10) grade10HonorsSemesters += 1;
          if (grade === 11) grade11HonorsSemesters += 1;
        }
      });
    });

    const cappedGrade10 = Math.min(4, grade10HonorsSemesters);
    const cappedHonorsSemesters = Math.min(8, cappedGrade10 + grade11HonorsSemesters);
    const honorsSemesters = grade10HonorsSemesters + grade11HonorsSemesters;

    return {
      basePoints,
      semesterCount,
      honorsSemesters,
      cappedHonorsSemesters,
      unweighted: semesterCount > 0 ? basePoints / semesterCount : null,
      cappedWeighted: semesterCount > 0 ? (basePoints + cappedHonorsSemesters) / semesterCount : null,
      uncappedWeighted: semesterCount > 0 ? (basePoints + honorsSemesters) / semesterCount : null
    };
  }

  function formatGPA(value) {
    return Number.isFinite(value) ? value.toFixed(3) : "—";
  }

  function displayName(nameValue, compact = false) {
    return compact ? nameValue.compact : nameValue.regular;
  }

  function resolvedSubjectName(currentSubject, choiceIndex = -1, compact = false) {
    const chosen = Number.isInteger(choiceIndex) && choiceIndex >= 0
      ? currentSubject.alternateNames?.[choiceIndex]
      : null;
    return displayName(chosen ?? currentSubject.name, compact);
  }

  const api = {
    CATALOG_META,
    GPA_SCALE_MAXIMA,
    SHSID_WEIGHTED_PRESET_MAXIMA,
    SHSID_WEIGHTED_SCHOOL_MAXIMUM,
    UC_CAPPED_SCHOOL_MAXIMUM,
    DEFAULT_SCORES,
    IB_SCORES,
    IB_OTHER_SCORES,
    TOK_EE_MATRIX,
    US_UNWEIGHTED_GRADE_POINTS,
    presets,
    computeSubjectGPA,
    computeGroupGPA,
    computePresetTotals,
    computePresetGPA,
    computeUnweightedTotals,
    computeUnweightedGPA,
    computeSubjectUnweightedGPA,
    computeCumulativeTotals,
    computeUCGPA,
    isSubjectUCEligible,
    getUnweightedGradePoint,
    getUCGradePoint,
    selectedLevel,
    selectedCredit,
    selectedScore,
    resolvedSubjectName,
    formatGPA
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  global.SHSIDCatalog = api;
})(typeof window !== "undefined" ? window : globalThis);
