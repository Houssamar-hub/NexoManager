export const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const buildStudentFilter = ({ center, search, status, schoolLevel }) => {
  const filter = { center };

  if (status) filter.status = status;
  if (typeof schoolLevel === "string" && schoolLevel.trim()) {
    filter.schoolLevel = new RegExp(escapeRegExp(schoolLevel.trim()), "i");
  }

  if (typeof search === "string" && search.trim()) {
    const pattern = escapeRegExp(search.trim());
    const regex = new RegExp(pattern, "i");
    filter.$or = [
      { firstName: regex },
      { lastName: regex },
      { registrationNumber: regex },
      { parentPhone: regex },
      { parentName: regex },
      {
        $expr: {
          $regexMatch: {
            input: {
              $concat: [
                { $ifNull: ["$firstName", ""] },
                " ",
                { $ifNull: ["$lastName", ""] },
              ],
            },
            regex: pattern,
            options: "i",
          },
        },
      },
    ];
  }

  return filter;
};
