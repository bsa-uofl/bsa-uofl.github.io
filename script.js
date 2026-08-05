const studentContainer = document.querySelector("#student-profiles");
const alumniContainer = document.querySelector("#alumni-profiles");
const searchInput = document.querySelector("#profile-search");
const year = document.querySelector("#year");
const currentProfiles = window.currentStudentProfiles || [];
const formerProfiles = window.alumniProfiles || [];

year.textContent = new Date().getFullYear();

function createProfileCard(profile) {
  return `
    <article class="profile-card">
      <img src="${profile.picture}" alt="Portrait illustration for ${profile.name}" loading="lazy" />
      <div class="profile-content">
        <p class="profile-status">${profile.status === "current" ? "Current Student" : "Alumni"}</p>
        <h3>${profile.name}</h3>
        <p class="profile-title">${profile.title}</p>
        <p>${profile.bio}</p>
        <div class="profile-links">
          <a href="mailto:${profile.email}">Email</a>
          <a href="${profile.linkedin}" target="_blank" rel="noreferrer">LinkedIn</a>
        </div>
      </div>
    </article>
  `;
}

function profileMatchesSearch(profile, query) {
  const searchableText = [
    profile.name,
    profile.status,
    profile.title,
    profile.email,
    profile.bio
  ]
    .join(" ")
    .toLowerCase();

  return searchableText.includes(query.toLowerCase());
}

function renderProfiles(query = "") {
  const students = currentProfiles.filter((profile) => profileMatchesSearch(profile, query));
  const alumni = formerProfiles.filter((profile) => profileMatchesSearch(profile, query));

  studentContainer.innerHTML = students.map(createProfileCard).join("") || emptyState("current students");
  alumniContainer.innerHTML = alumni.map(createProfileCard).join("") || emptyState("alumni");
}

function emptyState(groupName) {
  return `<p class="empty-state">No ${groupName} matched your search. Try another keyword.</p>`;
}

searchInput.addEventListener("input", (event) => renderProfiles(event.target.value));
renderProfiles();
