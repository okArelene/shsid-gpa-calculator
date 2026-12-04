const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const calculator = require("../app.js");

const pageHtml = fs.readFileSync(new URL("../index.html", `file://${__filename}`), "utf8");
const stylesCss = fs.readFileSync(new URL("../styles.css", `file://${__filename}`), "utf8");

function inputFor(preset, levelIndex, scoreIndex) {
  return preset.subjects.map(() => ({ levelIndex, scoreIndex }));
}

function blankInputFor(preset) {
  return preset.subjects.map(() => ({ levelIndex: 0, scoreIndex: null }));
}

function blankNamesFor(preset) {
  return preset.subjects.map(() => -1);
}

test("loads every Swift preset", () => {
  assert.equal(calculator.presets.length, 14);
  assert.deepEqual(calculator.presets.map((preset) => preset.id), [
    "stockshsidgrade6",
    "stockshsidgrade7",
    "stockshsidgrade8",
    "stockshsidgrade9",
    "stockshsidgrade10",
    "stockshsidgrade11-2m2-1m3",
    "stockshsidgrade11-1m2-1m3-1m45",
    "stockshsidgrade11-1m2-1m3-1m4-1m5",
    "stockshsidgrade11-ib",
    "stockshsidgrade11-ibee",
    "stockshsidgrade12-2m2-1m3",
    "stockshsidgrade12-1m2-1m3-1m45",
    "stockshsidgrade12-1m2-1m3-1m4-1m5",
    "stockshsidgrade12-ibee"
  ]);
});

test("Grade 11 and 12 schedule labels use the original module notation", () => {
  const expectedBySuffix = new Map([
    ["2m2-1m3", "AP/A-Level · 2× M1 + 1× M2"],
    ["1m2-1m3-1m45", "AP/A-Level · 1× M1 + M2 + M3/4"],
    ["1m2-1m3-1m4-1m5", "AP/A-Level · 1× M1 + M2 + M3 + M4"]
  ]);

  for (const grade of [11, 12]) {
    for (const [suffix, expected] of expectedBySuffix) {
      const currentPreset = calculator.getPresetById(`stockshsidgrade${grade}-${suffix}`);
      assert.equal(currentPreset.subtitle, expected);
      assert.doesNotMatch(currentPreset.subtitle, /science module|elective/i);
    }
  }
});

test("method section documents local credits and both UC resources", () => {
  assert.match(pageHtml, /Class of 2027 credit reference/);
  assert.match(pageHtml, /Grade 9 Limit 1, CAS, PE, and public electives are left out/);
  assert.match(pageHtml, /under 55 minutes/);
  assert.match(pageHtml, /55 minutes or longer/);
  assert.match(pageHtml, /changed midyear/);
  assert.match(pageHtml, /Enter the reported grade from 1–7/);
  assert.match(pageHtml, /unbased/);
  assert.match(pageHtml, /A− = 3\.7, B\+ = 3\.4/);
  assert.match(pageHtml, /up to 8 honors points/);
  assert.match(pageHtml, /freshman-admission-discipline/);
  assert.match(pageHtml, /gpa-requirement\.html/);
});

test("footer credits the original calculator and updated web rules", () => {
  assert.match(pageHtml, /Original calculator by Michel Guo ’23/);
  assert.match(pageHtml, /Web edition with updated rules by Tom Ding ’27/);
});

test("mobile viewport keeps zoom available and supports iPhone safe areas", () => {
  assert.match(pageHtml, /width=device-width, initial-scale=1, viewport-fit=cover/);
  assert.doesNotMatch(pageHtml, /user-scalable=no|maximum-scale=1/);
});

test("Chrome base-select keeps its picker icon in the control row", () => {
  assert.match(
    stylesCss,
    /select::picker-icon \{[\s\S]*?position: absolute;[\s\S]*?right: 10px;/
  );
});

test("new sessions default to light theme", () => {
  const state = calculator.createDefaultState();
  assert.equal(state.theme, "light");
  assert.equal(state.version, 6);
  assert.equal(calculator.STORAGE_KEY, "shsid-gpa-calculator-v6");
});

test("IB subjects use plain 1–7 scores with the former high-band GPA values", () => {
  assert.deepEqual(
    calculator.IB_SCORES.map(({ percentageName }) => percentageName),
    ["1", "2", "3", "4", "5", "6", "7"]
  );
  assert.deepEqual(
    calculator.IB_SCORES.map(({ baseGPA }) => baseGPA),
    [0, 0, 0, 2.6, 3.3, 3.9, 4.5]
  );
  assert.equal(calculator.IB_SCORES.some(({ percentageName }) => /^[HL]/.test(percentageName)), false);
});

test("breakdown pairs weighted and unweighted semester GPAs", () => {
  const state = calculator.createDefaultState();
  const presetState = state.byPreset[state.singlePresetId];
  presetState.inputs[0] = { levelIndex: 4, scoreIndex: 7 };
  const results = calculator.renderResults(state);

  assert.match(results, /Semester weighted and unweighted GPA breakdown/);
  assert.match(results, />W \/ UW</);
  assert.match(results, /4\.500 <span aria-hidden="true">\/<\/span> 4\.000/);
});

test("derives stable absolute GPA scale ceilings from the local catalog", () => {
  assert.deepEqual(calculator.GPA_SCALE_MAXIMA, {
    shsidWeighted: calculator.SHSID_WEIGHTED_SCHOOL_MAXIMUM.gpa,
    unweighted: 4,
    ucCapped: 4 + 8 / 24
  });
  assert.equal(calculator.formatGPA(calculator.SHSID_WEIGHTED_SCHOOL_MAXIMUM.gpa), "4.438");
  assert.equal(calculator.SHSID_WEIGHTED_SCHOOL_MAXIMUM.semesters, 8);
  assert.deepEqual(calculator.SHSID_WEIGHTED_SCHOOL_MAXIMUM.gradePresetIds, [
    "stockshsidgrade9",
    "stockshsidgrade10",
    "stockshsidgrade11-ib",
    "stockshsidgrade12-ibee"
  ]);
  assert.equal(
    calculator.formatGPA(calculator.SHSID_WEIGHTED_PRESET_MAXIMA.stockshsidgrade10.gpa),
    "4.431"
  );
  for (const preset of calculator.presets.filter(({ grade, track }) => grade === 11 && track === "ap-a-level")) {
    assert.equal(
      calculator.formatGPA(calculator.SHSID_WEIGHTED_PRESET_MAXIMA[preset.id].gpa),
      "4.481",
      `${preset.id} should use the X-free Chinese ceiling`
    );
  }
  assert.equal(
    calculator.formatGPA(calculator.SHSID_WEIGHTED_PRESET_MAXIMA["stockshsidgrade12-2m2-1m3"].gpa),
    "4.481"
  );
  for (const presetId of [
    "stockshsidgrade12-1m2-1m3-1m45",
    "stockshsidgrade12-1m2-1m3-1m4-1m5"
  ]) {
    assert.equal(calculator.formatGPA(calculator.SHSID_WEIGHTED_PRESET_MAXIMA[presetId].gpa), "4.479");
  }
  assert.equal(
    calculator.formatGPA(calculator.SHSID_WEIGHTED_PRESET_MAXIMA["stockshsidgrade11-ib"].gpa),
    "4.500"
  );
  assert.deepEqual(calculator.UC_CAPPED_SCHOOL_MAXIMUM, {
    gpa: 4 + 8 / 24,
    aGSemesters: 24,
    honorsPoints: 8,
    grade10PresetId: "stockshsidgrade10",
    grade11PresetId: "stockshsidgrade11-1m2-1m3-1m45"
  });
});

test("SHSID weighted maximum follows the selected single or cumulative schedules", () => {
  const state = calculator.createDefaultState();
  assert.equal(calculator.formatGPA(calculator.shsidWeightedMaximumForState(state)), "4.431");

  state.mode = "cumulative";
  state.cumulativeYears = [9, 10, 11, 12].map((grade) => calculator.createYearState(grade));
  state.cumulativeYears.find((year) => year.grade === 11).presetId = "stockshsidgrade11-ib";
  state.cumulativeYears.find((year) => year.grade === 12).presetId = "stockshsidgrade12-ibee";
  assert.equal(calculator.formatGPA(calculator.shsidWeightedMaximumForState(state)), "4.438");
});

test("UC GPA is unavailable in single-semester results and remains available cumulatively", () => {
  const state = calculator.createDefaultState();
  const singleResults = calculator.renderResults(state);
  assert.match(singleResults, /Not available for semester/);
  assert.doesNotMatch(singleResults, /UC unweighted|UC uncapped|UC honors used/);

  state.mode = "cumulative";
  const cumulativeResults = calculator.renderResults(state);
  assert.doesNotMatch(cumulativeResults, /Not available for semester/);
  assert.match(cumulativeResults, /UC capped/);
  assert.match(cumulativeResults, /UC unweighted/);
});

test("course rows always render Chinese, English, Maths, Sciences, then other electives", () => {
  const grade10 = calculator.getPresetById("stockshsidgrade10");
  const grade10State = calculator.createSinglePresetState(grade10);
  assert.deepEqual(
    calculator.orderedSubjectEntries(grade10, grade10State).map((entry) => entry.subjectIndex),
    [1, 0, 2, 4, 5, 3, 6]
  );

  const grade9 = calculator.getPresetById("stockshsidgrade9");
  const grade9State = calculator.createSinglePresetState(grade9);
  const biologyIndex = grade9.subjects[5].alternateNames.findIndex((name) => name.regular === "Biology");
  grade9State.nameChoices[5] = biologyIndex;
  assert.deepEqual(
    calculator.orderedSubjectEntries(grade9, grade9State).map((entry) => entry.subjectIndex),
    [4, 0, 1, 3, 5, 6, 2]
  );

  const grade11Ib = calculator.getPresetById("stockshsidgrade11-ib");
  const grade11IbState = calculator.createSinglePresetState(grade11Ib);
  grade11IbState.nameChoices[3] = 0;
  assert.equal(calculator.courseCategory(grade11Ib.subjects[3], 0), "sciences");
  const computerScienceIndex = grade11Ib.subjects[3].alternateNames.findIndex(
    (name) => name.regular === "Computer Science"
  );
  assert.equal(calculator.courseCategory(grade11Ib.subjects[3], computerScienceIndex), "other");
});

test("grade 10 all top scores at first level matches level offsets", () => {
  const preset = calculator.getPresetById("stockshsidgrade10");
  const result = calculator.computePresetGPA(preset, inputFor(preset, 0, 7));
  assert.equal(calculator.formatGPA(result), "4.000");
});

test("unweighted GPA uses the full plus and minus letter-grade scale", () => {
  assert.equal(calculator.US_UNWEIGHTED_GRADE_POINTS.A, 4);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "A-" }), 3.7);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "B+" }), 3.4);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "B-" }), 2.7);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "C+" }), 2.4);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "C/C-" }), 2);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "C-" }), 1.7);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "D" }), 1);
  assert.equal(calculator.getUnweightedGradePoint({ letterName: "F" }), 0);
});

test("UC GPA still ignores plus and minus modifiers", () => {
  assert.equal(calculator.getUCGradePoint({ letterName: "A-" }), 4);
  assert.equal(calculator.getUCGradePoint({ letterName: "B+" }), 3);
  assert.equal(calculator.getUCGradePoint({ letterName: "C/C-" }), 2);
});

test("unweighted GPA counts visible courses equally", () => {
  const preset = calculator.getPresetById("stockshsidgrade10");
  const inputs = inputFor(preset, 0, 0);
  inputs[0] = { levelIndex: 0, scoreIndex: 7 };
  inputs[1] = { levelIndex: 0, scoreIndex: 5 };
  inputs[2] = { levelIndex: 0, scoreIndex: 2 };
  assert.equal(calculator.formatGPA(calculator.computeUnweightedGPA(preset, inputs)), "1.400");
});

test("IB ToK and EE use the combined matrix as one half-credit group", () => {
  const preset = calculator.getPresetById("stockshsidgrade11-ibee");
  const inputs = inputFor(preset, 0, 6);
  inputs[6] = { levelIndex: 0, scoreIndex: 3 };
  inputs[7] = { levelIndex: 0, scoreIndex: 4 };
  assert.equal(calculator.formatGPA(calculator.computePresetGPA(preset, inputs)), "4.500");
});

test("max subject group contributes only the stronger weighted module", () => {
  const preset = calculator.getPresetById("stockshsidgrade11-1m2-1m3-1m4-1m5");
  const inputs = inputFor(preset, 0, 0);
  inputs[4] = { levelIndex: 2, scoreIndex: 6 };
  inputs[5] = { levelIndex: 4, scoreIndex: 6, choiceIndex: 0 };
  assert.equal(calculator.formatGPA(calculator.computePresetGPA(preset, inputs)), "0.800");
});

test("locks the official Class of 2027 Grade 9 and Grade 10 credit table", () => {
  const grade9 = calculator.getPresetById("stockshsidgrade9");
  const grade10 = calculator.getPresetById("stockshsidgrade10");
  assert.deepEqual(grade9.subjects.map((subject) => subject.levels[0].weight), [6, 6, 4, 4, 3, 4, 4]);
  assert.deepEqual(grade10.subjects.map((subject) => subject.levels[0].weight), [6, 3, 6, 4, 4, 4, 4]);
});

test("locks the official Grade 11 module credits and course-specific exception", () => {
  const twoScience = calculator.getPresetById("stockshsidgrade11-2m2-1m3");
  const oneScience = calculator.getPresetById("stockshsidgrade11-1m2-1m3-1m45");
  const splitElectives = calculator.getPresetById("stockshsidgrade11-1m2-1m3-1m4-1m5");
  assert.deepEqual(twoScience.subjects.map((subject) => subject.levels[0].weight), [6, 6, 6, 6, 4.5, 3]);
  assert.deepEqual(oneScience.subjects.map((subject) => subject.levels[0].weight), [6, 6, 6, 4.5, 3, 3]);
  assert.deepEqual(splitElectives.subjects.map((subject) => subject.levels[0].weight), [6, 6, 6, 4.5, 3, 6, 3]);

  const combinedElective = oneScience.subjects[4];
  const computerSkills = combinedElective.alternateNames.findIndex(({ regular }) => regular === "Computer Skills");
  const environmentalScience = combinedElective.alternateNames.findIndex(({ regular }) => regular === "Environmental Science");
  assert.equal(calculator.selectedCredit(combinedElective, { levelIndex: 4, choiceIndex: computerSkills }), 3);
  assert.equal(calculator.selectedCredit(combinedElective, { levelIndex: 0, choiceIndex: environmentalScience }), 6);
});

test("Grade 12 uses its own official non-IB courses and course-specific credits", () => {
  const preset = calculator.getPresetById("stockshsidgrade12-1m2-1m3-1m45");
  const module1 = preset.subjects[2];
  const module2 = preset.subjects[3];
  const module34 = preset.subjects[4];

  assert.deepEqual(module1.alternateNames.map(({ regular }) => regular), [
    "Biology", "Chemistry", "Physics", "Environmental Science"
  ]);
  assert.deepEqual(module2.alternateNames.map(({ regular }) => regular), [
    "A-Level Advanced Math",
    "A-Level Economics",
    "Economics",
    "History",
    "Business Management",
    "Social Foundations 25",
    "Psychology",
    "Philosophy 23"
  ]);
  assert.deepEqual(module34.alternateNames.map(({ regular }) => regular), [
    "Creative Writing",
    "Law Foundations 21",
    "Environmental Engineering",
    "World Language",
    "High School Art"
  ]);

  const socialFoundations = module2.alternateNames.findIndex(({ regular }) => regular === "Social Foundations 25");
  const history = module2.alternateNames.findIndex(({ regular }) => regular === "History");
  assert.equal(calculator.selectedCredit(module2, { levelIndex: 4, choiceIndex: socialFoundations }), 3);
  assert.equal(calculator.selectedCredit(module2, { levelIndex: 0, choiceIndex: history }), 4.5);
});

test("non-GPA Grade 9 and activity courses are absent from calculation presets", () => {
  const catalogNames = calculator.presets.flatMap((preset) => preset.subjects.flatMap((subject) => [
    subject.name.regular,
    ...(subject.alternateNames?.map(({ regular }) => regular) ?? [])
  ]));
  for (const excludedName of ["Limit 1", "CAS", "PE", "Public Elective"]) {
    assert.equal(catalogNames.includes(excludedName), false, `${excludedName} must not enter GPA calculations`);
  }
});

test("Grades 10 through 12 never offer Chinese X", () => {
  for (const preset of calculator.presets.filter(({ grade }) => grade >= 10)) {
    const chinese = preset.subjects.find(({ name }) => name.regular === "Chinese");
    assert.ok(chinese, `${preset.id} should include Chinese`);
    assert.equal(
      chinese.levels.some(({ name }) => name === "X"),
      false,
      `${preset.id} should not include Chinese X`
    );
  }

  const grade10 = calculator.getPresetById("stockshsidgrade10");
  const chineseLevels = grade10.subjects[1].levels;
  assert.equal(chineseLevels[3].name, "IX");
  assert.equal(chineseLevels[4].name, "AP");
  assert.equal(chineseLevels[4].ucHonors, true);
});

test("saved Grade 11 and 12 Chinese X selections migrate to IX", () => {
  for (const presetId of ["stockshsidgrade11-2m2-1m3", "stockshsidgrade12-2m2-1m3"]) {
    const preset = calculator.getPresetById(presetId);
    const chineseIndex = preset.subjects.findIndex(({ name }) => name.regular === "Chinese");
    const oldSingleState = calculator.createSinglePresetState(preset);
    const oldCumulativeState = calculator.createCumulativePresetState(preset);
    oldSingleState.inputs[chineseIndex].levelIndex = 4;
    oldCumulativeState.inputs[chineseIndex] = {
      levelIndex: 4,
      scoreIndices: [null, null]
    };

    assert.equal(calculator.sanitizeSinglePresetState(preset, oldSingleState).inputs[chineseIndex].levelIndex, 3);
    assert.deepEqual(
      calculator.sanitizeCumulativePresetState(preset, oldCumulativeState).inputs[chineseIndex].levelIndices,
      [3, 3]
    );
    assert.equal(preset.subjects[chineseIndex].levels[3].name, "IX");
  }
});

test("one semester weighted GPA is weighted points divided by course credits", () => {
  const preset = calculator.getPresetById("stockshsidgrade10");
  const inputs = blankInputFor(preset);
  inputs[0] = { levelIndex: 4, scoreIndex: 7 }; // English AP: 4.5 × 6
  inputs[1] = { levelIndex: 3, scoreIndex: 6 }; // Chinese IX: 4.0 × 3
  inputs[2] = { levelIndex: 3, scoreIndex: 6 }; // Math AP: 4.2 × 6
  inputs[3] = { levelIndex: 3, scoreIndex: 5 }; // History AP: 3.9 × 5
  inputs[4] = { levelIndex: 1, scoreIndex: 7 }; // Science H: 4.3 × 4
  inputs[5] = { levelIndex: 0, scoreIndex: 5 }; // Science S: 3.4 × 4
  inputs[6] = { levelIndex: 2, scoreIndex: 6 }; // Elective AP: 4.2 × 4

  const totals = calculator.computePresetTotals(preset, inputs);
  assert.equal(totals.weightedPoints, 131.3);
  assert.equal(totals.totalWeight, 32);
  assert.equal(calculator.formatGPA(totals.gpa), "4.103");
});

test("blank rows are omitted instead of being treated as failing grades", () => {
  const preset = calculator.getPresetById("stockshsidgrade10");
  const inputs = blankInputFor(preset);
  inputs[0] = { levelIndex: 0, scoreIndex: 7 };
  const totals = calculator.computePresetTotals(preset, inputs);
  assert.equal(totals.completedGroups, 1);
  assert.equal(totals.totalWeight, 6);
  assert.equal(totals.weightedPoints, 24);
  assert.equal(calculator.formatGPA(totals.gpa), "4.000");
});

test("cumulative GPA is the arithmetic mean of entered semester GPAs", () => {
  const grade9 = calculator.getPresetById("stockshsidgrade9");
  const grade10 = calculator.getPresetById("stockshsidgrade10");
  const grade9Semester1 = blankInputFor(grade9);
  const grade10Semester2 = blankInputFor(grade10);
  grade9Semester1[0] = { levelIndex: 0, scoreIndex: 7 }; // Semester GPA 4.000
  grade10Semester2[1] = { levelIndex: 0, scoreIndex: 5 }; // Semester GPA 3.400

  const totals = calculator.computeCumulativeTotals([
    { grade: 9, semester: 1, label: "G9 S1", preset: grade9, inputs: grade9Semester1 },
    { grade: 10, semester: 2, label: "G10 S2", preset: grade10, inputs: grade10Semester2 }
  ]);

  assert.equal(totals.weightedPoints, 34.2);
  assert.equal(totals.totalWeight, 9);
  assert.equal(totals.semesterCount, 2);
  assert.equal(calculator.formatGPA(totals.weightedGPA), "3.700");
  assert.deepEqual(totals.semesterResults.map((semester) => semester.label), ["G9 S1", "G10 S2"]);
  assert.deepEqual(
    totals.semesterResults.map((semester) => calculator.formatGPA(semester.unweightedGPA)),
    ["4.000", "3.400"]
  );
});

test("blank semesters are excluded from the cumulative divisor", () => {
  const grade9 = calculator.getPresetById("stockshsidgrade9");
  const filled = blankInputFor(grade9);
  filled[0] = { levelIndex: 0, scoreIndex: 7 };
  const totals = calculator.computeCumulativeTotals([
    { grade: 9, semester: 1, preset: grade9, inputs: filled },
    { grade: 9, semester: 2, preset: grade9, inputs: blankInputFor(grade9) }
  ]);
  assert.equal(totals.semesterCount, 1);
  assert.equal(calculator.formatGPA(totals.weightedGPA), "4.000");
});

test("cumulative state stores independent levels and grades for both semesters", () => {
  const preset = calculator.getPresetById("stockshsidgrade10");
  const state = calculator.createCumulativePresetState(preset);
  state.inputs[4].levelIndices = [1, 0];
  state.inputs[4].separateLevels = true;
  state.inputs[4].scoreIndices[0] = 7;
  assert.deepEqual(state.inputs[4], {
    levelIndices: [1, 0],
    separateLevels: true,
    scoreIndices: [7, null]
  });
  assert.deepEqual(state.inputs[5], {
    levelIndices: [0, 0],
    separateLevels: false,
    scoreIndices: [null, null]
  });
});

test("legacy shared cumulative levels migrate to both semesters", () => {
  const preset = calculator.getPresetById("stockshsidgrade10");
  const legacy = {
    inputs: preset.subjects.map(() => ({ levelIndex: 0, scoreIndices: [null, null] })),
    nameChoices: blankNamesFor(preset)
  };
  legacy.inputs[3].levelIndex = 3;

  const migrated = calculator.sanitizeCumulativePresetState(preset, legacy);
  assert.deepEqual(migrated.inputs[3].levelIndices, [3, 3]);
  assert.equal(migrated.inputs[3].separateLevels, false);
});

test("v4 IB high and low bands migrate to numeric scores without shifting grades", () => {
  const presetId = "stockshsidgrade11-ib";
  const legacy = calculator.createDefaultState();
  legacy.version = 4;
  legacy.singlePresetId = presetId;
  legacy.byPreset[presetId].inputs.slice(0, 6).forEach((input, index) => {
    input.scoreIndex = [7, 6, 5, 4, 1, 0][index];
  });

  const year = calculator.createYearState(11);
  year.presetId = presetId;
  year.byPreset[presetId].inputs[0].scoreIndices = [3, 2];
  legacy.cumulativeYears = [year];

  const migrated = calculator.sanitizeState(legacy);
  assert.deepEqual(
    migrated.byPreset[presetId].inputs.slice(0, 6).map(({ scoreIndex }) => scoreIndex),
    [6, 6, 5, 5, 3, 2]
  );
  assert.deepEqual(
    migrated.cumulativeYears[0].byPreset[presetId].inputs[0].scoreIndices,
    [4, 4]
  );
});

test("v5 senior selections migrate to the revised course catalog without remapping IB again", () => {
  const grade11Id = "stockshsidgrade11-1m2-1m3-1m45";
  const grade12Id = "stockshsidgrade12-1m2-1m3-1m4-1m5";
  const grade11 = calculator.getPresetById(grade11Id);
  const grade12 = calculator.getPresetById(grade12Id);
  const legacy = calculator.createDefaultState();
  legacy.version = 5;
  legacy.singlePresetId = grade11Id;
  legacy.byPreset[grade11Id].inputs[3].levelIndex = 3; // Old Module 2 AP index.
  legacy.byPreset[grade11Id].nameChoices[3] = 1; // Human Geography.
  legacy.byPreset[grade11Id].nameChoices[4] = 4; // Computer Skills.

  const ibId = "stockshsidgrade11-ib";
  legacy.byPreset[ibId].inputs[0].scoreIndex = 6;

  const year = calculator.createYearState(12);
  year.presetId = grade12Id;
  year.byPreset[grade12Id].inputs[3].levelIndices = [3, 3];
  year.byPreset[grade12Id].nameChoices[4] = 5; // Introduction to Law.
  legacy.cumulativeYears = [year];

  const migrated = calculator.sanitizeState(legacy);
  const grade11State = migrated.byPreset[grade11Id];
  assert.equal(grade11.subjects[3].levels[grade11State.inputs[3].levelIndex].name, "AP");
  assert.equal(
    grade11.subjects[3].alternateNames[grade11State.nameChoices[3]].regular,
    "Geography"
  );
  assert.equal(
    grade11.subjects[4].alternateNames[grade11State.nameChoices[4]].regular,
    "Computer Skills"
  );
  assert.equal(migrated.byPreset[ibId].inputs[0].scoreIndex, 6);

  const grade12State = migrated.cumulativeYears[0].byPreset[grade12Id];
  assert.deepEqual(grade12State.inputs[3].levelIndices, [4, 4]);
  assert.equal(
    grade12.subjects[4].alternateNames[grade12State.nameChoices[4]].regular,
    "Law Foundations 21"
  );
});

test("calculation entries carry selected courses into course-specific credit math", () => {
  const presetId = "stockshsidgrade12-1m2-1m3-1m45";
  const preset = calculator.getPresetById(presetId);
  const state = calculator.createDefaultState();
  state.singlePresetId = presetId;
  const presetState = state.byPreset[presetId];
  const module2Index = 3;
  const socialFoundations = preset.subjects[module2Index].alternateNames.findIndex(
    ({ regular }) => regular === "Social Foundations 25"
  );
  presetState.nameChoices[module2Index] = socialFoundations;
  presetState.inputs[module2Index] = { levelIndex: 4, scoreIndex: 7 };

  const [entry] = calculator.calculationEntries(state);
  assert.equal(entry.inputs[module2Index].choiceIndex, socialFoundations);
  const totals = calculator.computePresetTotals(preset, entry.inputs);
  assert.equal(totals.totalWeight, 3);
  assert.equal(totals.weightedPoints, 13.5);
});

test("semester-specific levels affect credits, weighted GPA, and UC honors independently", () => {
  const preset = calculator.getPresetById("stockshsidgrade10");
  const presetState = calculator.createCumulativePresetState(preset);
  presetState.inputs[3] = {
    levelIndices: [0, 3], // History S, then AP
    separateLevels: true,
    scoreIndices: [7, 7]
  };
  const entries = calculator.SEMESTERS.map((semester, semesterIndex) => ({
    grade: 10,
    semester,
    label: `G10 S${semester}`,
    preset,
    inputs: calculator.semesterInputs(presetState, semesterIndex),
    nameChoices: presetState.nameChoices
  }));

  const totals = calculator.computeCumulativeTotals(entries);
  assert.equal(totals.totalWeight, 9);
  assert.deepEqual(
    totals.semesterResults.map((semester) => calculator.formatGPA(semester.weightedGPA)),
    ["4.000", "4.500"]
  );
  assert.equal(calculator.formatGPA(totals.weightedGPA), "4.250");
  assert.equal(calculator.formatGPA(totals.unweightedGPA), "4.000");

  const uc = calculator.computeUCGPA(entries);
  assert.equal(uc.semesterCount, 2);
  assert.equal(uc.honorsSemesters, 1);
  assert.equal(uc.cappedHonorsSemesters, 1);
  assert.equal(calculator.formatGPA(uc.cappedWeighted), "4.500");
});

test("cumulative UI discloses separate level controls only when requested", () => {
  const state = calculator.createDefaultState();
  state.mode = "cumulative";
  state.cumulativeYears = [calculator.createYearState(10)];
  const year = state.cumulativeYears[0];
  const presetState = year.byPreset[year.presetId];

  const sharedHtml = calculator.renderCumulativeWorkspace(state);
  assert.match(sharedHtml, /aria-hidden="true">→<\/span> Different Level in S2\?/);
  assert.match(sharedHtml, /mobile-control-label" aria-hidden="true">Level/);
  assert.match(sharedHtml, /mobile-control-label" aria-hidden="true">S1 grade/);
  assert.match(sharedHtml, /mobile-control-label" aria-hidden="true">S2 grade/);
  assert.doesNotMatch(sharedHtml, /aria-label="Semester 2 level for History"/);

  presetState.inputs[3] = {
    levelIndices: [0, 3],
    separateLevels: true,
    scoreIndices: [7, 7]
  };
  const splitHtml = calculator.renderCumulativeWorkspace(state);
  assert.match(splitHtml, /aria-label="Semester 1 level for History"/);
  assert.match(splitHtml, /aria-label="Semester 2 level for History"/);
  assert.match(splitHtml, /Use same level/);
  assert.match(splitHtml, /S1 4 cr · S2 5 cr/);
  assert.match(splitHtml, /UC \+1 S2/);
});

test("cumulative year motion stays scoped to the expanding course body", () => {
  const state = calculator.createDefaultState();
  state.mode = "cumulative";
  const cumulativeHtml = calculator.renderCumulativeWorkspace(state);

  assert.match(cumulativeHtml, /class="year-body-motion"/);
  assert.match(
    stylesCss,
    /\.year-body-motion \{[\s\S]*?grid-template-rows: 1fr;[\s\S]*?240ms/
  );
  assert.match(
    stylesCss,
    /\.year-body-motion\.is-collapsed \{[\s\S]*?grid-template-rows: 0fr;[\s\S]*?180ms/
  );
});

test("each cumulative year expands into two calculation entries", () => {
  const state = calculator.createDefaultState();
  state.mode = "cumulative";
  const entries = calculator.calculationEntries(state);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries.map((entry) => entry.semester), [1, 2]);
  assert.deepEqual(entries.map((entry) => entry.label), ["Grade 9 · Semester 1", "Grade 9 · Semester 2"]);
});

test("adding a cumulative grade collapses older years and opens the new one", () => {
  const state = calculator.createDefaultState();
  assert.equal(calculator.addCumulativeYear(state, 11), true);
  assert.deepEqual(state.cumulativeYears.map((year) => year.grade), [9, 11]);
  assert.equal(state.cumulativeYears.find((year) => year.grade === 9).collapsed, true);
  assert.equal(state.cumulativeYears.find((year) => year.grade === 11).collapsed, false);
  assert.equal(calculator.addCumulativeYear(state, 11), false);
});

test("v2 cumulative grades migrate to Semester 1 without fabricating Semester 2", () => {
  const grade9 = calculator.getPresetById("stockshsidgrade9");
  const legacyInputs = blankInputFor(grade9);
  legacyInputs[0] = { levelIndex: 0, scoreIndex: 7 };
  const migrated = calculator.sanitizeState({
    version: 2,
    mode: "cumulative",
    singlePresetId: "stockshsidgrade10",
    cumulativeYears: [{
      grade: 9,
      presetId: grade9.id,
      byPreset: { [grade9.id]: { inputs: legacyInputs, nameChoices: blankNamesFor(grade9) } }
    }]
  });
  const migratedInput = migrated.cumulativeYears[0].byPreset[grade9.id].inputs[0];
  assert.deepEqual(migratedInput.scoreIndices, [7, null]);
  assert.deepEqual(migratedInput.levelIndices, [0, 0]);
  assert.equal(migratedInput.separateLevels, false);
});

test("UC GPA uses separate Grade 10 and 11 A-G semesters with the 4/8 honors caps", () => {
  const grade9 = calculator.getPresetById("stockshsidgrade9");
  const grade10 = calculator.getPresetById("stockshsidgrade10");
  const grade11 = calculator.getPresetById("stockshsidgrade11-2m2-1m3");
  const grade12 = calculator.getPresetById("stockshsidgrade12-2m2-1m3");
  const grade10Inputs = blankInputFor(grade10);
  const grade11Inputs = blankInputFor(grade11);
  const grade11Names = blankNamesFor(grade11);
  const outsideWindow = blankInputFor(grade9);
  const outsideWindow12 = blankInputFor(grade12);

  outsideWindow[0] = { levelIndex: 0, scoreIndex: 7 };
  outsideWindow12[0] = { levelIndex: 3, scoreIndex: 7 };
  grade10Inputs[0] = { levelIndex: 4, scoreIndex: 7 }; // English AP
  grade10Inputs[2] = { levelIndex: 3, scoreIndex: 7 }; // Math AP
  grade10Inputs[3] = { levelIndex: 3, scoreIndex: 7 }; // History AP
  grade11Inputs[0] = { levelIndex: 3, scoreIndex: 7 }; // Math AP
  grade11Inputs[1] = { levelIndex: 4, scoreIndex: 7 }; // English AP
  grade11Inputs[2] = { levelIndex: 4, scoreIndex: 7 }; // Science AP
  grade11Names[2] = 0; // Biology

  const entries = [
    { grade: 9, semester: 1, preset: grade9, inputs: outsideWindow, nameChoices: blankNamesFor(grade9) },
    { grade: 10, semester: 1, preset: grade10, inputs: grade10Inputs, nameChoices: blankNamesFor(grade10) },
    { grade: 10, semester: 2, preset: grade10, inputs: grade10Inputs, nameChoices: blankNamesFor(grade10) },
    { grade: 11, semester: 1, preset: grade11, inputs: grade11Inputs, nameChoices: grade11Names },
    { grade: 11, semester: 2, preset: grade11, inputs: grade11Inputs, nameChoices: grade11Names },
    { grade: 12, semester: 1, preset: grade12, inputs: outsideWindow12, nameChoices: blankNamesFor(grade12) }
  ];

  const uc = calculator.computeUCGPA(entries);
  assert.equal(uc.semesterCount, 12);
  assert.equal(uc.honorsSemesters, 12);
  assert.equal(uc.cappedHonorsSemesters, 8);
  assert.equal(calculator.formatGPA(uc.unweighted), "4.000");
  assert.equal(calculator.formatGPA(uc.cappedWeighted), "4.667");
  assert.equal(calculator.formatGPA(uc.uncappedWeighted), "5.000");
});

test("school H and A-Level courses do not earn UC honors points", () => {
  const grade10 = calculator.getPresetById("stockshsidgrade10");
  const grade11 = calculator.getPresetById("stockshsidgrade11-2m2-1m3");
  const grade10Inputs = blankInputFor(grade10);
  const grade11Inputs = blankInputFor(grade11);
  grade10Inputs[0] = { levelIndex: 2, scoreIndex: 7 }; // English H
  grade11Inputs[0] = { levelIndex: 2, scoreIndex: 7 }; // Math A-Level

  const uc = calculator.computeUCGPA([
    { grade: 10, semester: 1, preset: grade10, inputs: grade10Inputs, nameChoices: blankNamesFor(grade10) },
    { grade: 11, semester: 1, preset: grade11, inputs: grade11Inputs, nameChoices: blankNamesFor(grade11) }
  ]);
  assert.equal(uc.honorsSemesters, 0);
  assert.equal(calculator.formatGPA(uc.cappedWeighted), "4.000");
});

test("AP Chinese and IB courses earn automatic UC honors points", () => {
  const grade10 = calculator.getPresetById("stockshsidgrade10");
  const grade11Ib = calculator.getPresetById("stockshsidgrade11-ib");
  const grade10Inputs = blankInputFor(grade10);
  const ibInputs = blankInputFor(grade11Ib);
  const chineseApIndex = grade10.subjects[1].levels.findIndex((level) => level.name === "AP");
  grade10Inputs[1] = { levelIndex: chineseApIndex, scoreIndex: 7 };
  ibInputs[0] = { levelIndex: 0, scoreIndex: 6 };

  const uc = calculator.computeUCGPA([
    { grade: 10, semester: 1, preset: grade10, inputs: grade10Inputs, nameChoices: blankNamesFor(grade10) },
    { grade: 11, semester: 1, preset: grade11Ib, inputs: ibInputs, nameChoices: blankNamesFor(grade11Ib) }
  ]);
  assert.equal(chineseApIndex >= 0, true);
  assert.equal(uc.honorsSemesters, 2);
  assert.equal(calculator.formatGPA(uc.cappedWeighted), "5.000");
});

test("A-G inclusion is automatic and unresolved course choices are excluded", () => {
  const grade10 = calculator.getPresetById("stockshsidgrade10");
  const inputs = blankInputFor(grade10);
  const names = blankNamesFor(grade10);
  inputs[4] = { levelIndex: 1, scoreIndex: 7 };

  let uc = calculator.computeUCGPA([{ grade: 10, semester: 1, preset: grade10, inputs, nameChoices: names }]);
  assert.equal(uc.semesterCount, 0);

  names[4] = 0; // Biology
  uc = calculator.computeUCGPA([{ grade: 10, semester: 1, preset: grade10, inputs, nameChoices: names }]);
  assert.equal(uc.semesterCount, 1);
  assert.equal(calculator.formatGPA(uc.cappedWeighted), "4.000");
});

test("catalog-marked non-A-G choices are excluded without a user override", () => {
  const grade11 = calculator.getPresetById("stockshsidgrade11-1m2-1m3-1m45");
  const elective = grade11.subjects[4];
  const computerSkillsIndex = elective.alternateNames.findIndex((name) => name.regular === "Computer Skills");
  assert.equal(computerSkillsIndex >= 0, true);
  assert.equal(calculator.isSubjectUCEligible(elective, computerSkillsIndex), false);
});

test("ToK and EE contribute only after both matrix grades are selected", () => {
  const preset = calculator.getPresetById("stockshsidgrade11-ibee");
  const inputs = blankInputFor(preset);
  inputs[6] = { levelIndex: 0, scoreIndex: 4 };
  let totals = calculator.computePresetTotals(preset, inputs);
  assert.equal(totals.totalWeight, 0);
  inputs[7] = { levelIndex: 0, scoreIndex: 3 };
  totals = calculator.computePresetTotals(preset, inputs);
  assert.equal(totals.totalWeight, 0.5);
  assert.equal(calculator.formatGPA(totals.gpa), "4.500");
});
