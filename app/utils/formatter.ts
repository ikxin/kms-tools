export const getSuccessRate = ({ success, total }: MonitorCounts) => {
  return total ? success / total : null
}

export const getRateColor = (value: number | null) => {
  if (value === null) return undefined
  if (value >= 1) {
    return 'green'
  } else if (value >= 0.9) {
    return 'orange'
  } else {
    return 'red'
  }
}

export const getDelayColor = (value: number | null) => {
  if (value === null) return undefined
  if (value <= 200) {
    return 'green'
  } else if (value <= 400) {
    return 'orange'
  } else {
    return 'red'
  }
}
