// Get the HTML elements used to load, sort, and display courses.
const fileInput = document.getElementById("file");
const sortDropdown = document.getElementById("sort");
const courseList = document.getElementById("courseList");
const detailsPanel = document.getElementById("details");
const fileMessage = document.getElementById("message");

// Each filter name matches both a course property and a dropdown ID in the HTML.
const filterFields = ["department", "level", "credits", "instructor"];
let allCourses = [];
let selectedCourse = null;


// 1. Store all eight fields together for each course.

class Course {
  constructor(record) {
    this.id = record.id;
    this.title = record.title;
    this.department = record.department;
    this.level = record.level;
    this.credits = record.credits;
    this.instructor = record.instructor;
    this.description = record.description;
    this.semester = record.semester;
  }

  // Dropdowns store text, so a numeric value like 3 must become "3" to match.
  getValue(field) {
    const value = this[field];

    if (typeof value === "number") return String(value);
    if (typeof value === "string") return value.trim();
    return "";
  }

  // Give missing information a readable label in the details panel.
  getDetail(field) {
    return this.getValue(field) || "Not provided";
  }
}


// 2. Read the selected JSON file and build the course array.

function loadFile() {
  const file = fileInput.files[0];
  if (!file) return;

  const reader = new FileReader();

  // Once reading finishes, load the result if this file is still selected.
  reader.onload = () => {
    if (fileInput.files[0] === file) {
      loadCourses(reader.result);
    }
  };

  reader.onerror = () => {
    if (fileInput.files[0] === file) {
      fileMessage.textContent = "The file could not be read.";
    }
  };

  reader.readAsText(file);
}

function loadCourses(fileText) {
  // Parse the file text, then check that the result is an array.
  let records;

  try {
    records = JSON.parse(fileText);
  } catch {
    fileMessage.textContent = "Invalid JSON file format.";
    return;
  }

  if (!Array.isArray(records)) {
    fileMessage.textContent = "The JSON file must contain an array of courses.";
    return;
  }

  // Start a fresh course list for this file.
  allCourses = [];

  for (const record of records) {
    // Skip unusable entries and continue reading the rest of the file.
    if (record === null || typeof record !== "object") continue;
    if (Array.isArray(record) || Object.keys(record).length === 0) continue;

    allCourses.push(new Course(record));
  }

  fileMessage.textContent = "";
  if (allCourses.length < records.length) {
    fileMessage.textContent = "Invalid course entries were skipped.";
  }

  // Call fillDropdown once for department, then level, credits, and instructor.
  for (const field of filterFields) {
    fillDropdown(field);
  }

  selectedCourse = null;
  sortDropdown.value = "";
  displayCourses();
}


// 3. Fill one dropdown with the different values found in the course array.

function fillDropdown(field) {
  const dropdown = document.getElementById(field);
  const addedValues = [];

  // Remove the previous file's options and start with All.
  dropdown.replaceChildren(new Option("All", ""));

  // The field stays the same during this loop. Only the course changes.
  for (const course of allCourses) {
    const value = course.getValue(field);

    if (value !== "" && !addedValues.includes(value)) {
      addedValues.push(value);                 // Remember it to avoid duplicates.
      dropdown.add(new Option(value, value));  // Add it to the visible menu.
    }
  }
}


// 4. Check whether one course matches the selected filters.

function matchesFilters(course) {
  // Check this same course against each of the four dropdowns.
  for (const field of filterFields) {
    const selectedValue = document.getElementById(field).value;

    // An empty value means All. Any mismatch on an active filter rejects the course.
    if (selectedValue !== "" && course.getValue(field) !== selectedValue) {
      return false;
    }
  }

  // Reaching the end means the course passed every active filter.
  return true;
}


// 5. Sort the matching courses by ID, title, or semester.

function semesterRank(semester) {
  const seasons = ["Winter", "Spring", "Summer", "Fall"];
  const parts = semester.split(" ");
  const seasonNumber = seasons.indexOf(parts[0]);
  const year = parts[1];

  // A valid semester has a known season followed by a four-digit year.
  if (parts.length !== 2 || seasonNumber === -1 || !/^\d{4}$/.test(year)) {
    return null;
  }

  // Give each year four positions so Fall 2025 comes before Winter 2026.
  return Number(year) * 4 + seasonNumber;
}

function sortCourses(matchingCourses) {
  const selectedSort = sortDropdown.value;
  if (selectedSort === "") return;

  // For "title-desc", field is "title" and direction is -1 to reverse the order.
  const [field, order] = selectedSort.split("-");
  const direction = order === "asc" ? 1 : -1;

  matchingCourses.sort((firstCourse, secondCourse) => {
    const firstValue = firstCourse.getValue(field);
    const secondValue = secondCourse.getValue(field);

    if (field === "semester") {
      const firstRank = semesterRank(firstValue);
      const secondRank = semesterRank(secondValue);

      // Put missing or invalid semesters last in either direction.
      if (firstRank === secondRank) return 0;
      if (firstRank === null) return 1;
      if (secondRank === null) return -1;

      return (firstRank - secondRank) * direction;
    }

    // Compare titles and IDs as text. Numeric comparison puts CS2 before CS10.
    const comparison = firstValue.localeCompare(secondValue, undefined, {
      numeric: true
    });

    return comparison * direction;
  });
}


// 6. Display the matching courses as clickable rows.

function displayCourses() {
  // filter() passes each course to matchesFilters and keeps it if the result is true.
  const matchingCourses = allCourses.filter(matchesFilters);
  sortCourses(matchingCourses);

  // Remove the old rows before showing the new results.
  courseList.replaceChildren();

  // Clear the details if the selected course is no longer in the list.
  if (!matchingCourses.includes(selectedCourse)) {
    selectedCourse = null;
    detailsPanel.textContent = "Select a course to see its details.";
  }

  if (matchingCourses.length === 0) {
    const listItem = document.createElement("li");
    listItem.textContent = "No courses to display.";
    courseList.appendChild(listItem);
    return;
  }

  // Create one row per matching course. Clicking its button opens that course.
  for (const course of matchingCourses) {
    const listItem = document.createElement("li");
    const courseButton = document.createElement("button");

    courseButton.textContent = course.getValue("id") || course.getDetail("title");
    courseButton.addEventListener("click", () => displayDetails(course));

    listItem.appendChild(courseButton);
    courseList.appendChild(listItem); // Add the finished row to the page.
  }
}


// 7. Show the clicked course in the details panel.

function displayDetails(course) {
  selectedCourse = course;
  detailsPanel.replaceChildren();

  // Use the course ID as the heading.
  const heading = document.createElement("h3");
  heading.textContent = course.getDetail("id");
  detailsPanel.appendChild(heading);

  // Show each field on its own line with a bold label.
  const detailFields = ["title", "department", "level", "credits", "instructor", "semester"];

  for (const field of detailFields) {
    const line = document.createElement("p");
    const label = document.createElement("strong");

    // Turn a field name like "department" into the label "Department: ".
    label.textContent = field.charAt(0).toUpperCase() + field.slice(1) + ": ";
    line.append(label, course.getDetail(field));
    detailsPanel.appendChild(line);
  }

  // Show the course description below the labeled fields.
  const description = document.createElement("p");
  description.textContent = course.getDetail("description");
  detailsPanel.appendChild(description);
}


// 8. Connect the file picker and dropdowns to their functions.

fileInput.addEventListener("change", loadFile);
sortDropdown.addEventListener("change", displayCourses);

// Changing any filter rebuilds the list using the current dropdown selections.
for (const field of filterFields) {
  document.getElementById(field).addEventListener("change", displayCourses);
}