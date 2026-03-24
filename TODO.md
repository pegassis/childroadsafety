# TODO List

## Task: Show child proximity alert only once when reaching 100m

### Completed Changes:
1. [x] Modified fetchChildrenLocations function to:
   - Remove random generation code
   - Fetch real children locations from Firestore only
   - Show children's names on the map (from Firestore data)

2. [x] Add tracking state to prevent duplicate alerts:
   - Added `alertedChildren` state (Set<string>) to track children who have already received 100m alert
   - Modified `showConsolidatedAlert` function to filter alerts for children not yet alerted
   - Added logic to mark children as alerted after showing the alert
   - Show alert only once when child reaches 100m distance
   - Clear the tracking when journey stops or route is cleared

### Summary:
- Previously the alert showed continuously as the car approached (e.g., "1930m", "1800m", etc.)
- Now the alert shows only ONCE when the child reaches exactly 100m distance
- Added state tracking (`alertedChildren`) for alerted children to prevent duplicate alerts
- Reset alerted children when journey starts or route is cleared

